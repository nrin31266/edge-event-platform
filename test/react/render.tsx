import { useEffect, useState, type ReactNode } from "react";
import { render as renderUi, type RenderOptions } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

function TestRouter({ children }: { children: ReactNode }) {
  const [router] = useState(() =>
    createMemoryRouter([{ path: "*", element: children }], {
      initialEntries: [window.location.pathname + window.location.search],
    }),
  );
  useEffect(() => () => router.dispose(), [router]);
  return <RouterProvider router={router} />;
}

export function render(
  ui: ReactNode,
  options?: Omit<RenderOptions, "wrapper">,
) {
  return renderUi(ui, { ...options, wrapper: TestRouter });
}
