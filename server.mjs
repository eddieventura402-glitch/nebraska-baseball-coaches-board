// Tiny local static server for GAME NIGHT (no dependencies). Local testing only.
// Usage: node server.mjs [port]   ->  http://localhost:8787
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle, memoryStore } from './netlify/lib/board-core.mjs';
const root = fileURLToPath(new URL('.', import.meta.url));
const board = memoryStore(); // stands in for Netlify Blobs locally
const port = Number(process.argv[2] || process.env.PORT || 8787);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon' };
http.createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/api/board') { // same logic as the Netlify function, kept in memory
      let body = null; if (req.method === 'POST') { let raw = ''; for await (const c of req) raw += c; try { body = JSON.parse(raw); } catch {} }
      const out = await handle(board, req.method, body); res.writeHead(out.status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); return res.end(JSON.stringify(out.json));
    }
    if (/^\/join(\/[A-Za-z]{0,4})?\/?$/.test(p)) p = '/join/index.html'; // same rewrite as _redirects
    if (p.endsWith('/')) p += 'index.html';
    const f = normalize(join(root, p));
    if (!f.startsWith(root) || f.includes('node_modules') || f.includes('/tools/') || f.includes('/netlify/')) { res.writeHead(404); return res.end('not found'); }
    const s = await stat(f); if (!s.isFile()) throw new Error('nf');
    res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(await readFile(f));
  } catch { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); }
}).listen(port, '0.0.0.0', () => console.log('GAME NIGHT local server: http://localhost:' + port));
