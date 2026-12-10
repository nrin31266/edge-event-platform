import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Button } from "@/components/ui/button";
import "./index.css";
import App from "./App.tsx";
import {
  createBrowserRouter,
  RouterProvider,
  ScrollRestoration,
} from "react-router";

function AppRoot() {
  return (
    <>
      <App />
      <ScrollRestoration />
    </>
  );
}

function AppError() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-lg flex-col justify-center gap-4 px-6">
      <h1 className="text-2xl font-semibold">Không thể mở trang này</h1>
      <p className="text-muted-foreground">
        Hãy tải lại trang hoặc quay về danh sách sự kiện để tiếp tục.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => window.location.reload()}>Tải lại trang</Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={<a href="/events">Về danh sách sự kiện</a>}
        />
      </div>
    </main>
  );
}

const router = createBrowserRouter([
  { path: "*", Component: AppRoot, ErrorBoundary: AppError },
]);

// biome-ignore lint/style/noNonNullAssertion: index.html owns the required root element.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
