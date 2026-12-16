import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";

const root = resolve("dist") + sep;
createServer(async (req, res) => {
  const path = resolve(root, req.url === "/" ? "index.html" : "." + req.url);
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
}).listen(4173, "127.0.0.1");
