import { describe, expect, it, vi } from "vitest";
import {
  cameraErrorMessage,
  oncePerScan,
  parseScan,
} from "../../src/react-app/features/checkin/scan";

const token = "tkn_4b68e91f-0e12-4f38-8926-2580df3f9bca";

describe("scanner input", () => {
  it("accepts an issued opaque token with optional surrounding whitespace", () => {
    expect(parseScan("evt_demo", ` ${token} `)).toEqual({
      eventId: "evt_demo",
      rawToken: token,
    });
  });

  it("rejects links, malformed payloads and empty events", () => {
    expect(
      parseScan("evt_demo", `https://example.test/?token=${token}`),
    ).toBeNull();
    expect(parseScan("evt_demo", "tkn_invalid")).toBeNull();
    expect(parseScan("", token)).toBeNull();
  });

  it("forwards one detection per camera run", () => {
    const submit = vi.fn();
    const detect = oncePerScan(submit);
    detect(token);
    detect(token);
    expect(submit).toHaveBeenCalledExactlyOnceWith(token);
  });

  it("provides feedback when camera access is denied or no camera exists", () => {
    expect(cameraErrorMessage(new DOMException("", "NotAllowedError"))).toMatch(
      /quyền/,
    );
    expect(cameraErrorMessage(new DOMException("", "NotFoundError"))).toMatch(
      /không có camera/i,
    );
  });
});
