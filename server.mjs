// Local test server: static files + /api/scores in memory (same logic as the Netlify function).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { handle, memoryStore } from './netlify/lib/scores-core.mjs';
const root = fileURLToPath(new URL('.', import.meta.url)); const board = memoryStore();
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname);
  if (p === '/api/scores') { let body = null; if (req.method === 'POST') { let raw = ''; for await (const c of req) raw += c; try { body = JSON.parse(raw); } catch {} }
    const out = await handle(board, req.method, u.searchParams, body); res.writeHead(out.status, { 'content-type': 'application/json' }); return res.end(JSON.stringify(out.json)); }
  if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p);
  if (!f.startsWith(root) || f.includes('node_modules') || f.includes('/netlify/') || f.includes('/tools/')) { res.writeHead(404); return res.end(); }
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end('not found'); } res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
}).listen(+process.argv[2] || 8788, () => console.log('Bored Games on http://localhost:' + (+process.argv[2] || 8788)));
