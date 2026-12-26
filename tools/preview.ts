// "npm run preview": serves the out folder the way GitHub Pages does, so what works here works there.
// Set NEXT_PUBLIC_BASE_PATH to the same value the build used, if any.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";

const out = resolve("out");
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const port = Number(process.env.PORT) || 4173;
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".txt": "text/plain", ".xml": "application/xml",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2", ".mp4": "video/mp4", ".webm": "video/webm",
};

createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  let path = decodeURIComponent(url.pathname);
  let status = 200;
  let file = "";
  if (path === base && base) return void res.writeHead(301, { location: `${base}/` }).end();
  if (path.startsWith(`${base}/`)) {
    path = path.slice(base.length);
    file = resolve(join(out, path));
    if (file !== out && !file.startsWith(out + sep)) file = "";
    else if (existsSync(file) && statSync(file).isDirectory()) {
      if (!path.endsWith("/")) return void res.writeHead(301, { location: `${base}${path}/` }).end();
      file = join(file, "index.html");
    } else if (!existsSync(file) && existsSync(`${file}.html`)) file += ".html";
  }
  if (!file || !existsSync(file)) [status, file] = [404, join(out, "404.html")];
  const size = statSync(file).size;
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "");
  const start = range ? Number(range[1]) : 0;
  const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  res.writeHead(range ? 206 : status, {
    "content-type": TYPES[extname(file)] ?? "application/octet-stream", "content-length": end - start + 1, "accept-ranges": "bytes",
    ...(range ? { "content-range": `bytes ${start}-${end}/${size}` } : {}),
  });
  if (req.method === "HEAD") return void res.end();
  createReadStream(file, { start, end }).on("error", () => res.destroy()).pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`Preview: http://localhost:${port}${base}/`));
