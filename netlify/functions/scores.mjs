// Netlify Function: /api/scores (see ../lib/scores-core.mjs). Uses Netlify Blobs, free with every Netlify site.
import { getStore } from '@netlify/blobs';
import { handle } from '../lib/scores-core.mjs';
export default async (req) => {
  const s = getStore('boredgames'); const store = { get: (k) => s.get(k, { type: 'json' }), set: (k, v) => s.setJSON(k, v) };
  let body = null; if (req.method === 'POST') { try { body = await req.json(); } catch {} }
  const out = await handle(store, req.method, new URL(req.url).searchParams, body);
  return new Response(JSON.stringify(out.json), { status: out.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
};
export const config = { path: '/api/scores' };
