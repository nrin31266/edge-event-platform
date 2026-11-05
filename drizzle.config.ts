import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "drizzle-kit";

// Tự động tìm file SQLite cục bộ được sinh bởi Wrangler Miniflare
function getLocalD1DatabasePath(): string {
  const d1Dir = path.resolve(
    ".wrangler/state/v3/d1/miniflare-D1DatabaseObject",
  );
  if (fs.existsSync(d1Dir)) {
    const files = fs
      .readdirSync(d1Dir)
      .filter((file) => file.endsWith(".sqlite") && file !== "metadata.sqlite");
    if (files.length > 0) {
      return path.join(d1Dir, files[0]);
    }
  }
  return ".wrangler/state/v3/d1/miniflare-D1DatabaseObject/fallback.sqlite";
}

export default defineConfig({
  schema: "./src/worker/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: {
    url: `file:${path.resolve(getLocalD1DatabasePath()).replace(/\\/g, "/")}`,
  },
});
