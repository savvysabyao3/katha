import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const root = path.resolve("out");
const prefix = "/katha";
const port = Number(process.env.KATHA_PREVIEW_PORT || 4173);
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".webp": "image/webp", ".txt": "text/plain", ".ico": "image/x-icon" };

createServer(async (request, response) => {
  try {
    const url = new URL(request.url || "/", "http://127.0.0.1");
    if (!url.pathname.startsWith(`${prefix}/`)) {
      response.writeHead(404).end();
      return;
    }
    let file = path.resolve(root, `.${decodeURIComponent(url.pathname.slice(prefix.length))}`);
    if (!file.startsWith(`${root}${path.sep}`) && file !== root) {
      response.writeHead(403).end();
      return;
    }
    if ((await stat(file)).isDirectory()) file = path.join(file, "index.html");
    const body = await readFile(file);
    response.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
    response.end(request.method === "HEAD" ? undefined : body);
  } catch (error) {
    if (error.code === "ENOENT") response.writeHead(404).end("Not found");
    else {
      console.error(error);
      response.writeHead(500).end("Static preview failed");
    }
  }
}).listen(port, "127.0.0.1", () => console.log(`Static reader: http://127.0.0.1:${port}/katha/`));
