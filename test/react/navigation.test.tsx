import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router";
import { DashboardShell } from "../../src/react-app/features/admin/dashboard-shell";
import { AdminEventForm } from "../../src/react-app/features/admin/events/event-form";
import { AdminMutationAccess } from "../../src/react-app/features/admin/mutation-access";

const user = {
  id: "admin",
  name: "Demo Admin",
  email: "admin@example.test",
  role: "admin" as const,
};
afterEach(cleanup);

it("keeps the sidebar mounted and protects unsaved forms through client navigation and Back", async () => {
  const router = createMemoryRouter(
    [
      {
        path: "/admin",
        element: (
          <AdminMutationAccess.Provider value={() => true}>
            <DashboardShell user={user}>
              <Outlet />
            </DashboardShell>
          </AdminMutationAccess.Provider>
        ),
        children: [
          { index: true, element: <h1>Overview</h1> },
          { path: "events", element: <AdminEventForm /> },
        ],
      },
    ],
    { initialEntries: ["/admin"] },
  );
  render(<RouterProvider router={router} />);
  const account = screen.getByRole("button", { name: "Tài khoản Demo Admin" });
  fireEvent.click(screen.getByRole("link", { name: "Sự kiện" }));
  await screen.findByLabelText(/Tên sự kiện/);
  expect(screen.getByRole("button", { name: "Tài khoản Demo Admin" })).toBe(
    account,
  );
  fireEvent.change(screen.getByLabelText(/Tên sự kiện/), {
    target: { value: "Bản nháp đang nhập" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Tổng quan" }));
  await screen.findByRole("alertdialog");
  fireEvent.click(screen.getByRole("button", { name: "Ở lại" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect((screen.getByLabelText(/Tên sự kiện/) as HTMLInputElement).value).toBe(
    "Bản nháp đang nhập",
  );
  void router.navigate(-1);
  await screen.findByRole("alertdialog");
  fireEvent.click(await screen.findByRole("button", { name: "Rời trang" }));
  await screen.findByRole("heading", { name: "Overview" });
  expect(screen.getByRole("button", { name: "Tài khoản Demo Admin" })).toBe(
    account,
  );
  router.dispose();
});

it("shows logout only in the account menu at the sidebar footer", async () => {
  const router = createMemoryRouter([
    { path: "*", element: <DashboardShell user={user} /> },
  ]);
  render(<RouterProvider router={router} />);
  expect(screen.queryByRole("button", { name: "Đăng xuất" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Tài khoản Demo Admin" }));
  expect(
    await screen.findByRole("menuitem", { name: "Đăng xuất" }),
  ).toBeTruthy();
  router.dispose();
});
