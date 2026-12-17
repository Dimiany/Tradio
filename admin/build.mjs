import { readFileSync, copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const url = process.env.ADMIN_SUPABASE_URL;
const key = process.env.ADMIN_SUPABASE_PUBLISHABLE_KEY;
if (
  ![
    "https://zztwmvjrddrvnxcpnvba.supabase.co",
    "https://bdbvleiixcpfplpuyepx.supabase.co",
  ].includes(url) ||
  !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key ?? "")
)
  throw Error(
    "Set ADMIN_SUPABASE_URL and ADMIN_SUPABASE_PUBLISHABLE_KEY for a supported project.",
  );
mkdirSync("dist", { recursive: true });
for (const file of ["admin.css", "_headers"])
  copyFileSync(file, "dist/" + file);
writeFileSync(
  "dist/index.html",
  readFileSync("index.html", "utf8").replace(
    "<html ",
    '<html data-url="' + url + '" data-key="' + key + '" ',
  ),
);
