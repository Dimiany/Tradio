import { loadCatalogue, renderSql } from "../scripts/catalogue";
import { readdirSync, readFileSync } from "node:fs";

/** Every migration in apply order, as the hosted databases receive them. */
export function migrations(): string[] {
  return readdirSync("supabase/migrations")
    .filter((f) => /^\d{14}_[a-z0-9_]+\.sql$/.test(f))
    .sort()
    .map((f) => readFileSync(`supabase/migrations/${f}`, "utf8"));
}

// Keep the actual retired IDs protected in every suite. Seed independent
// synthetic editions only in disposable PGlite databases.
export const fixtures = loadCatalogue()
  .filter((a) => a.status === "demo")
  .map((a) => ({ ...a, id: "fixture-" + a.id.replace(/-demo$/, "") }));
export function fixtureMigrations() {
  return [...migrations(), renderSql(fixtures)];
}
