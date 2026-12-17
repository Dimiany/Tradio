import { readdirSync, readFileSync } from "node:fs";

/** Every migration in apply order, as the hosted databases receive them. */
export function migrations(): string[] {
  return readdirSync("supabase/migrations")
    .filter((f) => /^\d{14}_[a-z0-9_]+\.sql$/.test(f))
    .sort()
    .map((f) => readFileSync(`supabase/migrations/${f}`, "utf8"));
}
