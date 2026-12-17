import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { migrations } from "./migrations";

async function database(t: { after: (close: () => Promise<void>) => void }) {
  const db = new PGlite();
  t.after(() => db.close());
  // Simulate only the auth schema and database roles in an ephemeral database.
  await db.exec(`
 create publication supabase_realtime;
 create role authenticated;
 create role anon;
 create schema auth;
 create table auth.users(id uuid primary key, raw_user_meta_data jsonb, email_confirmed_at timestamptz, phone text, phone_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to authenticated;`);
  for (const sql of migrations()) await db.exec(sql);
  return db;
}

test("request privacy, limits, attachment policies and cockpit decisions", async (t) => {
  const db = await database(t);
  const actor = "10000000-0000-4000-8000-000000000001",
    admin = "10000000-0000-4000-8000-000000000002",
    third = "10000000-0000-4000-8000-000000000003";
  const login = (id: string) =>
    db.exec(
      `reset role;set role authenticated;set request.jwt.claim.sub='${id}'`,
    );
  const denied = { code: "42501" };
  const contact = (mail: string, body = "Message") =>
    db.query("select public.submit_contact($1,'Help',$2)", [mail, body]);
  const mine = (id: string) =>
    db.query<{ id: string; status: string; handled_at: Date | null }>(
      "select * from public.my_requests($1)",
      [id],
    );
  const list = (id: string) =>
    db.query<{ id: string }>("select * from public.admin_requests($1)", [id]);
  const submit = (id: string) =>
    db.query("select public.submit_request($1,'incident','Help','Message')", [
      id,
    ]);
  const files = () => db.query("select name from storage.objects");
  const file = actor + "/" + third;
  const upload = (owner: string, path = file) =>
    db.query(
      "insert into storage.objects(bucket_id,name,owner_id) values ('request-attachments',$1,$2)",
      [path, owner],
    );
  await db.exec(`insert into auth.users(id) values ('${actor}'),('${admin}'),('${third}');
 insert into private.admin_roles(user_id,role) values ('${admin}','owner'); set role anon`);
  await assert.rejects(mine(actor), denied);
  await assert.rejects(submit(actor), denied);
  await assert.rejects(list(admin), denied);
  await assert.rejects(contact("bad"), { code: "23514" });
  await assert.rejects(contact("guest@example.invalid", "x".repeat(2001)), {
    code: "22023",
  });
  await contact("guest@example.invalid");
  await contact("Guest@example.invalid");
  await assert.rejects(contact("guest@example.invalid"), { code: "PT429" });
  for (let i = 0; i < 18; i++) await contact(`g${i}@example.invalid`);
  // A different visitor can still send after the former global limit.
  await contact("another@example.invalid");
  await assert.rejects(contact("  GUEST@example.invalid  "), { code: "PT429" });
  await login(actor);
  await assert.rejects(contact("guest@example.invalid"), denied);
  await assert.rejects(submit(third), denied);
  await assert.rejects(db.exec("select * from private.requests"), denied);
  const album = (path: string, count: number) =>
    db.query<{ id: string }>(
      "select public.submit_request($1,'album','Album','Add this','Sample',$2,$3) id",
      [actor, count, path],
    );
  await assert.rejects(album(third + "/" + actor, 10), { code: "23514" });
  await assert.rejects(album(file, 0), { code: "23514" });
  const id = (await album(file, 10)).rows[0]!.id;
  const handle = (owner: string, status = "approved", request = id) =>
    db.query("select public.admin_handle_request($1,$2,$3)", [
      owner,
      request,
      status,
    ]);
  await assert.rejects(handle(actor), denied);
  await assert.rejects(upload(actor, actor + "/" + admin), denied);
  // A valid path reserved by this account still cannot authorize a new upload.
  await assert.rejects(upload(actor), denied);
  assert.deepEqual((await files()).rows, []);
  // Simulate an object uploaded before this rollout for read/delete policy checks.
  await db.exec("reset role");
  await db.query(
    "insert into storage.objects(bucket_id,name,owner_id) values ('request-attachments',$1,$2)",
    [file, actor],
  );
  await login(actor);
  assert.deepEqual((await files()).rows, [{ name: file }]);
  for (let i = 0; i < 4; i++) await submit(actor);
  await assert.rejects(submit(actor), { code: "PT429" });
  await login(third);
  await assert.rejects(mine(actor), denied);
  assert.deepEqual((await mine(third)).rows, []);
  await assert.rejects(list(third), denied);
  await assert.rejects(list(admin), denied);
  await assert.rejects(handle(admin), denied);
  await assert.rejects(upload(third), denied);
  assert.deepEqual((await files()).rows, []);
  await db.exec("delete from storage.objects");
  await db.exec("reset role;set role anon");
  assert.deepEqual((await files()).rows, []);
  await login(admin);
  assert.equal((await list(admin)).rows.length, 26);
  assert.deepEqual((await files()).rows, [{ name: file }]);
  await handle(admin);
  await assert.rejects(handle(admin, "rejected"), { code: "PT409" });
  const second = (await list(admin)).rows[0]!;
  await handle(admin, "rejected", String(second.id));
  await login(actor);
  const row = (await mine(actor)).rows.find((r) => r.id === id)!;
  assert.equal(row.status, "approved");
  assert.ok(row.handled_at);
  assert.ok(!("handled_by" in row));
  await db.exec("delete from storage.objects");
  assert.deepEqual((await files()).rows, []);
  await assert.rejects(upload(actor), denied);
  await db.exec(
    `reset role;update private.profiles set active=false where user_id='${admin}'`,
  );
  await login(admin);
  await assert.rejects(list(admin), denied);
  await login(actor);
  await db.exec(`select public.delete_account('${actor}')`);
  await assert.rejects(mine(actor), denied);
  await db.exec("reset role");
  assert.deepEqual(
    (
      await db.query(
        "select owner from private.requests where owner is not null",
      )
    ).rows,
    [],
  );
});

test("anonymous contact safety cap covers rotating addresses and releases expired slots", async (t) => {
  const db = await database(t);
  await db.exec(`insert into private.requests(kind,email,subject,body,created_at)
 select 'contact','guest'||n||'@example.invalid','Help','Message',now() from generate_series(1,199) n;
 insert into private.requests(kind,email,subject,body,created_at)
 select 'contact','returning@example.invalid','Help','Message',now()-interval '61 minutes' from generate_series(1,2);
 set role anon`);
  await db.exec(
    "select public.submit_contact('returning@example.invalid','Help','Message')",
  );
  await assert.rejects(
    db.exec(
      "select public.submit_contact('different@example.invalid','Help','Message')",
    ),
    { code: "PT429" },
  );
});
