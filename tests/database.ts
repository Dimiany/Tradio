import { PGlite } from "@electric-sql/pglite";
import { fixtureMigrations } from "./migrations";

// Simulate only the auth schema and database roles in an ephemeral database.
const auth = `
 create publication supabase_realtime;
 create role authenticated;
 create role anon;
 create schema auth;
 create table auth.users(id uuid primary key, raw_user_meta_data jsonb, email text,
   email_confirmed_at timestamptz, phone text, phone_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to authenticated;`;

const templates = new Map<string, Promise<Blob | File>>();
async function template(sqlList: string[]) {
  const db = new PGlite();
  try {
    await db.exec(auth);
    for (const sql of sqlList) await db.exec(sql);
    return await db.dumpDataDir("none");
  } finally {
    await db.close();
  }
}

/**
 * A private in-memory database for one test. The migrations run once per test
 * file; each test then starts from its own copy (0.5 s instead of 4 s).
 */
export async function database(
  t: { after: (close: () => Promise<void>) => void },
  sqlList = fixtureMigrations(),
) {
  const key = sqlList.join("\n");
  let dump = templates.get(key);
  if (!dump) templates.set(key, (dump = template(sqlList)));
  const db = new PGlite({ loadDataDir: await dump });
  t.after(() => db.close());
  await db.waitReady;
  return db;
}
