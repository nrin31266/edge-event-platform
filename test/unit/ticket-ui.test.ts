import { afterEach, expect, it, vi } from "vitest";
import decodeQR from "qr/decode.js";
import encodeQR from "qr";
import type { TicketClaimData } from "../../src/shared/types/api";
import { fetchTicket } from "../../src/react-app/features/tickets/api";
import {
  localTicketLink,
  parseTicketRoute,
} from "../../src/react-app/features/tickets/navigation";
import { createTicketQrPixels } from "../../src/react-app/features/tickets/ticket-qr";
import { getTicketStatus } from "../../src/react-app/features/tickets/ticket-status";

const ticket: TicketClaimData = {
  id: "reg_fixture",
  ticketCode: "EVT-FIXTURE",
  attendeeName: "Local Attendee",
  attendeeEmail: "local@example.test",
  status: "confirmed",
  checkedInAt: null,
  createdAt: 1800000000000,
  qrToken: "tkn_4b68e91f-0e12-4f38-8926-2580df3f9bca",
  event: {
    id: "event_fixture",
    title: "Test event",
    slug: "test-event",
    location: "Hall A",
    startTime: 1800000000000,
    endTime: 1800003600000,
    status: "published",
  },
};
afterEach(() => vi.restoreAllMocks());

it("parses a reloadable ticket URL without requiring registration memory", () => {
  const route = parseTicketRoute(
    new URL("https://example.test/ticket/EVT-FIXTURE?token=tkn_fixture"),
  );
  expect(route).toEqual({ ticketCode: "EVT-FIXTURE", token: "tkn_fixture" });
  expect(
    parseTicketRoute(new URL("https://example.test/ticket/EVT-FIXTURE")),
  ).toEqual({ ticketCode: "EVT-FIXTURE", token: "" });
  expect(parseTicketRoute(new URL("https://example.test/events"))).toBeNull();
  expect(
    parseTicketRoute(new URL("https://example.test/ticket/%E0%A4%A")),
  ).toBeNull();
});

it.each(["http://localhost:5174", "http://192.168.1.13:5173"])(
  "keeps a new claim link on the current app origin: %s",
  (origin) => {
    const result = new URL(
      localTicketLink(
        "http://localhost:5173/ticket/EVT-FIXTURE?token=tkn_fixture",
        origin,
      ),
    );
    expect(result.origin).toBe(origin);
    expect(result.pathname).toBe("/ticket/EVT-FIXTURE");
    expect(result.searchParams.get("token")).toBe("tkn_fixture");
  },
);

it("rejects malformed or credential-bearing claim links", () => {
  for (const link of [
    "javascript:alert(1)",
    "https://example.test/events",
    "https://example.test/ticket/EVT-FIXTURE",
    "https://user:pass@example.test/ticket/EVT-FIXTURE?token=tkn_fixture",
  ]) {
    expect(() => localTicketLink(link, "https://example.test")).toThrow();
  }
});

it("does not send a request with a missing token", async () => {
  const spy = vi.spyOn(globalThis, "fetch");
  await expect(
    fetchTicket("EVT-FIXTURE", "", new AbortController().signal),
  ).rejects.toMatchObject({ code: "MISSING_TOKEN", retryable: false });
  expect(spy).not.toHaveBeenCalled();
});

it.each(["confirmed", "checked_in", "cancelled"] as const)(
  "reads the direct %s ticket object using a private same-origin GET",
  async (status) => {
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(Response.json({ ...ticket, status }));
    const result = await fetchTicket(
      "EVT-FIXTURE",
      ticket.qrToken,
      new AbortController().signal,
    );
    expect(result.status).toBe(status);
    expect(spy).toHaveBeenCalledWith(
      "/api/tickets/EVT-FIXTURE?token=tkn_4b68e91f-0e12-4f38-8926-2580df3f9bca",
      expect.objectContaining({
        cache: "no-store",
        referrerPolicy: "no-referrer",
        credentials: "omit",
        redirect: "manual",
        signal: expect.any(AbortSignal),
      }),
    );
  },
);

it.each([
  [404, "INVALID_TICKET", false],
  [500, "API_ERROR", true],
] as const)(
  "classifies HTTP %s without exposing response details",
  async (status, code, retryable) => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status }),
    );
    await expect(
      fetchTicket("EVT-FIXTURE", "tkn_fixture", new AbortController().signal),
    ).rejects.toMatchObject({ code, retryable });
  },
);

it("handles network failure and malformed/mismatched success responses", async () => {
  const spy = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValueOnce(new Error("Network"));
  await expect(
    fetchTicket("EVT-FIXTURE", "tkn_fixture", new AbortController().signal),
  ).rejects.toMatchObject({ code: "API_ERROR", retryable: true });
  for (const body of [
    { data: ticket },
    { ...ticket, qrToken: "tkn_other" },
    { ...ticket, ticketCode: "EVT-OTHER" },
  ]) {
    spy.mockResolvedValueOnce(Response.json(body));
    await expect(
      fetchTicket("EVT-FIXTURE", ticket.qrToken, new AbortController().signal),
    ).rejects.toMatchObject({ code: "API_ERROR" });
  }
});

it.each([
  ["confirmed", "published", true],
  ["checked_in", "published", false],
  ["cancelled", "published", false],
  ["confirmed", "completed", false],
] as const)(
  "only offers a usable QR for %s tickets at %s events",
  (status, eventStatus, canUseQr) => {
    expect(
      getTicketStatus({
        ...ticket,
        status,
        event: { ...ticket.event, status: eventStatus },
      }).canUseQr,
    ).toBe(canUseQr);
  },
);

it("encodes only the opaque raw token into a sharp raster that decodes correctly", () => {
  const image = createTicketQrPixels(
    "tkn_4b68e91f-0e12-4f38-8926-2580df3f9bca",
  );
  expect(image.width).toBeGreaterThanOrEqual(768);
  expect(image.height).toBe(image.width);
  expect(Array.from(image.data.slice(0, 4))).toEqual([255, 255, 255, 255]);
  expect(decodeQR(image)).toBe("tkn_4b68e91f-0e12-4f38-8926-2580df3f9bca");
});

it("does not substitute a short ticket code for the check-in token", () => {
  expect(() => createTicketQrPixels("EVT-FIXTURE")).toThrow();
});

it("preserves four white modules on every side of the exported QR", () => {
  const token = "tkn_4b68e91f-0e12-4f38-8926-2580df3f9bca";
  const image = createTicketQrPixels(token);
  // qr requires a positive border. Remove its one-module ring from the count.
  const modules =
    encodeQR(token, "raw", { ecc: "medium", border: 1 }).length - 2;
  const modulePixels = image.width / (modules + 8);
  expect(Number.isInteger(modulePixels)).toBe(true);
  const quietPixels = modulePixels * 4;
  const isWhite = (values: Uint8ClampedArray) =>
    values.every((value) => value === 255);
  expect(isWhite(image.data.subarray(0, image.width * quietPixels * 4))).toBe(
    true,
  );
  expect(
    isWhite(
      image.data.subarray((image.height - quietPixels) * image.width * 4),
    ),
  ).toBe(true);
  for (let row = quietPixels; row < image.height - quietPixels; row++) {
    const start = row * image.width * 4;
    expect(isWhite(image.data.subarray(start, start + quietPixels * 4))).toBe(
      true,
    );
    expect(
      isWhite(
        image.data.subarray(
          start + (image.width - quietPixels) * 4,
          start + image.width * 4,
        ),
      ),
    ).toBe(true);
  }
});

it("keeps a deleted event ticket readable while disabling its QR", () => {
  expect(
    getTicketStatus({
      ...ticket,
      event: { ...ticket.event, deletedAt: 1800000000001 },
    }),
  ).toMatchObject({ label: "Sự kiện đã được gỡ", canUseQr: false });
});
