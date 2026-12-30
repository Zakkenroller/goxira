/* Runs Goxira on this computer: node tools/serve.mjs, then open http://localhost:8888
   Synced progress is kept in memory and forgotten when this stops. */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { handle } from '../functions/sync.mjs'; import { memory } from '../tests/store.mjs';
const root = fileURLToPath(new URL('../site/', import.meta.url)), store = memory(), csp = fs.readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8').match(/Content-Security-Policy = "(.*)"/)[1];
const T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
http.createServer(async (q, s) => {
  const u = new URL(q.url, 'http://localhost'); s.setHeader('content-security-policy', csp);
  if (u.pathname === '/api/sync') { const b = []; for await (const c of q) b.push(c); const r = await handle(new Request(u, { method: q.method, headers: q.headers, body: b.length ? Buffer.concat(b) : undefined }), store); s.writeHead(r.status, Object.fromEntries(r.headers)); return s.end(await r.text()); }
  const f = path.join(root, path.normalize(decodeURIComponent(u.pathname)).replace(/\/$/, '/index.html'));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end('Not found'); }
  s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
}).listen(8888, () => console.log('http://localhost:8888'));
