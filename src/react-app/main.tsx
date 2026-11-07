import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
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
const router = createBrowserRouter([{ path: "*", Component: AppRoot }]);

// biome-ignore lint/style/noNonNullAssertion: index.html owns the required root element.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
