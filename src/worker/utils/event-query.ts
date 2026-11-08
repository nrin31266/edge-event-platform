import { sql } from "drizzle-orm";
import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core";
import { z } from "zod";

export const searchQuerySchema = z.string().trim().max(100).default("");

export function literalSearch(query: string, columns: AnySQLiteColumn[]) {
  if (!query) return undefined;
  // Avoid D1's 50-byte LIKE pattern limit; lower() preserves ASCII case folding.
  return sql`(${sql.join(
    columns.map((column) => sql`instr(lower(${column}), lower(${query})) > 0`),
    sql` OR `,
  )})`;
}

export function generateEventSlug(title: string) {
  const base =
    title
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[đĐ]/g, "d")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80)
      .replace(/-$/, "") || "su-kien";
  return `${base}-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;
}
