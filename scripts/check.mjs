// Runs the checks a change needs, in parallel. Usage:
//   npm run check                     picks them from the diff against origin/main
//   npm run check -- all              everything that runs without Docker
//   npm run check -- tests/x.spec.ts  only these browser specs (small changes)
// Logs go to test-results/check/<name>.log.
import { execFileSync, spawn } from "node:child_process";
import { createWriteStream, mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { availableParallelism } from "node:os";

const args = process.argv.slice(2);
const specs = args.filter((a) => /^tests\/[\w.-]+\.spec\.ts$/.test(a));
const all = args.includes("all");
const unknown = args.filter((a) => a !== "all" && !specs.includes(a));
if (unknown.length) {
  console.error(`Unknown argument: ${unknown.join(" ")}`);
  process.exit(2);
}

const git = (...a) =>
  execFileSync("git", a, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  })
    .split("\n")
    .filter(Boolean);
const base = git("merge-base", "origin/main", "HEAD")[0];
// --no-renames lists both sides of a move.
const changed = [
  ...git("diff", "--name-only", "--no-renames", base),
  ...git("ls-files", "--others", "--exclude-standard"),
];
const touches = (pattern) => all || changed.some((f) => pattern.test(f));
const tooling = "package(-lock)?\\.json$|tsconfig\\.json$|scripts/check\\.mjs$";

const code = touches(/^(?!docs\/)(?!.*\.md$)/);
// The database tests import pure modules and parsers from src/.
const db = touches(
  new RegExp(
    `^(supabase/|catalogue/|scripts/catalogue\\.ts|tests/[\\w.-]+(?<!\\.spec)\\.ts$|src/(?!\\w*Copy\\.ts$)[\\w.]+\\.ts$|${tooling})`,
  ),
);
const web =
  specs.length > 0 ||
  touches(
    new RegExp(
      `^(src/|assets/|public/|catalogue/|scripts/|index\\.ts$|app\\.json$|playwright\\.config\\.ts$|tests/([\\w.-]+\\.spec|guest|socialLayout)\\.ts$|tests/serve\\.mjs$|${tooling})`,
    ),
  );
const admin = touches(new RegExp(`^(admin/|tests/admin-browser|${tooling})`));

const freePort = () =>
  new Promise((done, fail) => {
    const server = createServer().on("error", fail);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => done(String(port)));
    });
  });

const dir = "test-results/check";
mkdirSync(dir, { recursive: true });
let failed = false;
function run(name, command, env = {}) {
  const started = Date.now();
  const path = `${dir}/${name}.log`;
  const log = createWriteStream(path);
  return new Promise((done) => {
    const child = spawn(command, {
      shell: true,
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    child.stdout.pipe(log, { end: false });
    child.stderr.pipe(log, { end: false });
    child.on("close", (exit) =>
      log.end(() => {
        const ok = exit === 0;
        const seconds = Math.round((Date.now() - started) / 1000);
        console.log(`${ok ? "pass" : "FAIL"}  ${name}  ${seconds}s`);
        if (!ok) {
          failed = true;
          const lines = readFileSync(path, "utf8").trimEnd().split("\n");
          console.log(
            `${lines.slice(-40).join("\n")}\n      full log: ${path}`,
          );
        }
        done(ok);
      }),
    );
  });
}

const jobs = [];
if (code)
  jobs.push(
    () => run("typecheck", "npm run typecheck"),
    () => run("format", "npm run format"),
    () => run("unit", "npm test"),
  );
if (db) jobs.push(() => run("db", "npm run test:db"));
if (admin)
  jobs.push(
    async () =>
      // The browser test intercepts every request, so the key is a placeholder.
      (await run("admin-build", "npm run build:admin", {
        ADMIN_SUPABASE_URL: "https://bdbvleiixcpfplpuyepx.supabase.co",
        ADMIN_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_local_check",
      })) && run("admin-browser", "node tests/admin-browser.mjs"),
  );
if (web)
  jobs.push(
    async () =>
      (await run("build", "npm run build:web", {
        EXPO_PUBLIC_GUEST_MODE: "1",
      })) &&
      run("e2e", `npm run test:e2e -- ${specs.join(" ")}`, {
        PORT: await freePort(),
      }),
  );

if (!jobs.length) console.log("Documentation only: nothing to run.");
if (availableParallelism() < 4) for (const job of jobs) await job();
else await Promise.all(jobs.map((job) => job()));
if (jobs.length)
  console.log(
    "Not covered here: account flows, Realtime (account workflow), native, real email.",
  );
process.exit(failed ? 1 : 0);
