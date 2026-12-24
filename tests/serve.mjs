import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";

const port = Number(process.env.PORT ?? 4173);
const root = resolve("dist") + sep;
createServer(async (req, res) => {
  const pathname = new URL(req.url, `http://127.0.0.1:${port}`).pathname;
  // Directory addresses such as / and /en/ serve their index.html, as on the host.
  const path = resolve(
    root,
    "." + (pathname.endsWith("/") ? pathname + "index.html" : pathname),
  );
  if (!path.startsWith(root)) return res.writeHead(403).end();
  try {
    const data = await readFile(path);
    res
      .writeHead(200, {
        "Content-Type": path.endsWith(".js")
          ? "application/javascript"
          : "text/html; charset=utf-8",
      })
      .end(data);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, "127.0.0.1");
