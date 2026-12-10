import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createBrowserRouter, RouterProvider } from "react-router";
import App from "../../src/react-app/App";
import { EventCover } from "../../src/react-app/features/events/event-cover";
import coverVariants from "../../src/react-app/features/events/cover-variants.json";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("loads a small list cover and tries the publisher original if it fails", () => {
  const [original, variants] = Object.entries(coverVariants)[0];
  render(
    <EventCover
      compact
      imageUrl={original}
      title="Sự kiện"
      startTime={1793928600000}
    />,
  );
  const cover = screen.getByRole("img", { name: "Ảnh bìa Sự kiện" });
  expect(cover.getAttribute("src")).toBe(variants.small);
  fireEvent.error(cover);
  expect(cover.getAttribute("src")).toBe(original);
  fireEvent.error(cover);
  expect(screen.queryByRole("img", { name: "Ảnh bìa Sự kiện" })).toBeNull();
});

it("keeps the hero, switches layouts without fetching again and shows event facts once", async () => {
  window.history.replaceState({}, "", "/events");
  const event = {
    id: "evt_a",
    slug: "hoi-thao",
    title: "[Demo] Hội thảo Thiết kế",
    description:
      "Một buổi chia sẻ thiết kế sản phẩm.\n\nNguồn: https://example.com/hoi-thao",
    imageUrl: "https://example.com/hoi-thao.jpg",
    location: "Hội trường A",
    startTime: 1800000000000,
    endTime: 1800003600000,
    maxCapacity: 20,
    currentRegistrations: 4,
    remainingSpots: 16,
    isFull: false,
    createdAt: 1,
  };
  vi.spyOn(Date, "now").mockReturnValue(event.startTime - 60_000);
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (path) =>
    Response.json(
      String(path).startsWith("/api/events?")
        ? {
            events: [event],
            pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
          }
        : event,
    ),
  );
  const router = createBrowserRouter([{ path: "*", Component: App }]);
  render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { name: event.title });
  expect(screen.getByText("Còn 16/20 vé")).toBeTruthy();
  expect(
    screen.getByRole("heading", { name: "Khám phá sự kiện tại Đà Nẵng" }),
  ).toBeTruthy();
  fireEvent.error(
    screen.getByRole("img", { name: /Ảnh bìa.*Hội thảo Thiết kế/ }),
  );
  expect(
    screen.queryByRole("img", { name: /Ảnh bìa.*Hội thảo Thiết kế/ }),
  ).toBeNull();
  expect(screen.getByRole("heading", { name: event.title })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Không gian Staff" })).toBeNull();
  expect(screen.getByRole("link", { name: "Đăng nhập" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Dạng danh sách" }));
  await waitFor(() => expect(window.location.search).toContain("view=list"));
  expect(fetch).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("link", { name: event.title }));
  await screen.findByRole("button", { name: "Đăng ký vé demo" });
  expect(screen.getByText("Còn 16/20 vé")).toBeTruthy();
  expect(screen.getAllByText(event.location)).toHaveLength(1);
  expect(screen.getAllByRole("heading", { name: event.title })).toHaveLength(1);
  expect(
    screen
      .getByRole("link", { name: /Xem nguồn sự kiện/ })
      .getAttribute("href"),
  ).toBe("https://example.com/hoi-thao");
  fireEvent.click(screen.getByRole("button", { name: "Danh sách sự kiện" }));
  await screen.findByRole("heading", { name: event.title });
  expect(
    screen
      .getByRole("button", { name: "Dạng danh sách" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  router.dispose();
});
