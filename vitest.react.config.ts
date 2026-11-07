import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src/react-app", import.meta.url)),
    },
  },
  test: {
    environment: "happy-dom",
    include: ["test/react/**/*.test.tsx"],
    restoreMocks: true,
  },
});
