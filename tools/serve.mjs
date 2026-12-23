// Serves web/ under the same kind of content policy the published page lives with.  node tools/serve.mjs [port]
import http from "http"; import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const ROOT = fileURLToPath(new URL("../web", import.meta.url)), TYPE = { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css", png: "image/png", woff2: "font/woff2" };
const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self'";
export const serve = (port = 0) => new Promise(ok => { const s = http.createServer((q, r) => {
  let f; try { f = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/\/$/, "/index.html")); if (!f.startsWith(ROOT + path.sep) || !fs.statSync(f).isFile()) throw 0; } catch { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPE[path.extname(f).slice(1)] || "application/octet-stream", "content-security-policy": CSP }); fs.createReadStream(f).pipe(r);
}).listen(port, () => ok(s)); });
if (process.argv[1] === fileURLToPath(import.meta.url)) { const s = await serve(+process.argv[2] || 8080); console.log(`http://localhost:${s.address().port}/`); }
