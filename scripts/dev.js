// Local server: npm run dev (reads .env)
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg" };
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost:3000");
  try {
    if (url.pathname.startsWith("/api/")) {
      const mod = await import(`../api/${path.basename(url.pathname)}.js`);
      const chunks = []; for await (const c of req) chunks.push(c);
      const out = await mod[req.method](new Request(url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }));
      res.writeHead(out.status, Object.fromEntries(out.headers)); return res.end(await out.text());
    }
    const file = path.join("public", path.normalize(url.pathname === "/" ? "/index.html" : url.pathname));
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" }); res.end(body);
  } catch { res.writeHead(404); res.end("Not found"); }
}).listen(3000, () => console.log("http://localhost:3000"));
