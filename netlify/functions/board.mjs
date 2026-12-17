// Netlify Function: /api/board (see ../lib/board-core.mjs). Uses Netlify Blobs, which comes free with every Netlify site.
import { getStore } from '@netlify/blobs';
import { handle } from '../lib/board-core.mjs';

export default async (req) => {
  const s = getStore('gamenight');
  const store = {
    get: (k) => s.get(k, { type: 'json' }),
    set: (k, v) => s.setJSON(k, v),
    del: (k) => s.delete(k),
    list: async (prefix) => { const keys = []; for await (const page of s.list({ prefix, paginate: true })) for (const b of page.blobs) keys.push(b.key); return keys; },
  };
  let body = null; if (req.method === 'POST') { try { body = await req.json(); } catch { body = null; } }
  const out = await handle(store, req.method, body);
  return new Response(JSON.stringify(out.json), { status: out.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
};
export const config = { path: '/api/board' };
