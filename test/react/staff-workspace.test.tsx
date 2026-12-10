import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createBrowserRouter, RouterProvider, useLocation } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { StaffWorkspace } from "../../src/react-app/features/checkin/staff-workspace";

const onExpired = vi.fn();
let router: ReturnType<typeof createBrowserRouter>;
function Workspace() {
  useLocation();
  return <StaffWorkspace onExpired={onExpired} canScan={() => true} />;
}
afterEach(() => {
  cleanup();
  router?.dispose();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

it("shows the cover of an assigned event", async () => {
  const startTime = Date.UTC(2026, 11, 14, 1);
  const cover = "https://example.test/cover.jpg";
  vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    Response.json({
      events: [
        {
          id: "vku-event",
          title: "Ngày hội VKU",
          slug: "vku-event",
          imageUrl: cover,
          location: "Hội trường VKU",
          startTime,
          endTime: startTime + 3_600_000,
          status: "published",
          maxCapacity: 100,
          currentRegistrations: 30,
          checkedIn: 0,
        },
      ],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    }),
  );
  window.history.replaceState(null, "", "/staff");
  router = createBrowserRouter([{ path: "*", element: <Workspace /> }]);
  render(<RouterProvider router={router} />);
  const image = await screen.findByRole("img", {
    name: "Ảnh bìa Ngày hội VKU",
  });
  expect(image.getAttribute("src")).toBe(cover);
  expect(image.getAttribute("loading")).toBe("lazy");
});

it.each([false, true])(
  "keeps Staff search mounted and focused while filtering (failure: %s)",
  async (failure) => {
    const list = {
      events: [],
      pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
    };
    let complete!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => {
      complete = resolve;
    });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (path) =>
      String(path).includes("q=Cloud") ? pending : Response.json(list),
    );
    window.history.replaceState(null, "", "/staff");
    router = createBrowserRouter([{ path: "*", element: <Workspace /> }]);
    render(<RouterProvider router={router} />);
    const input = await screen.findByLabelText<HTMLInputElement>("Tìm sự kiện");
    input.focus();
    fireEvent.change(input, { target: { value: "Cloud" } });
    await waitFor(() => expect(window.location.search).toContain("q=Cloud"));
    expect(screen.getByLabelText("Tìm sự kiện")).toBe(input);
    expect(document.activeElement).toBe(input);
    await act(async () =>
      complete(
        failure
          ? Response.json(
              { error: { code: "INTERNAL_ERROR", message: "Try again" } },
              { status: 500 },
            )
          : Response.json(list),
      ),
    );
    expect(screen.getByLabelText("Tìm sự kiện")).toBe(input);
    expect(input.value).toBe("Cloud");
    expect(document.activeElement).toBe(input);
    await act(async () => router.navigate("/staff?q=Other"));
    await waitFor(() => expect(input.value).toBe("Other"));
    await act(async () => router.navigate(-1));
    await waitFor(() => expect(input.value).toBe("Cloud"));
    await act(async () => router.navigate(1));
    await waitFor(() => expect(input.value).toBe("Other"));
  },
);
