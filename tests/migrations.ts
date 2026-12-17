import { loadCatalogue, renderSql } from "../scripts/catalogue";
import { readdirSync, readFileSync } from "node:fs";

/** Every migration in apply order, as the hosted databases receive them. */
export function migrations(): string[] {
  // PGlite has no Supabase Storage service. Exercise the real policies against
  // minimal catalog tables. Bucket size and MIME enforcement need Storage itself.
  const storage = `
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(bucket_id text references storage.buckets,name text,owner_id text,primary key(bucket_id,name));
    alter table storage.objects enable row level security;
    grant usage on schema storage to anon,authenticated;
    grant select,insert,update,delete on storage.objects to anon,authenticated;
  `;
  return [
    storage,
    ...readdirSync("supabase/migrations")
      .filter((f) => /^\d{14}_[a-z0-9_]+\.sql$/.test(f))
      .sort()
      .map((f) => readFileSync(`supabase/migrations/${f}`, "utf8")),
  ];
}

// Keep the actual retired IDs protected in every suite. Seed independent
// synthetic editions only in disposable PGlite databases.
export const fixtures = loadCatalogue()
  .filter((a) => a.status === "demo")
  .map((a) => ({ ...a, id: "fixture-" + a.id.replace(/-demo$/, "") }));
export function fixtureMigrations() {
  return [...migrations(), renderSql(fixtures)];
}
