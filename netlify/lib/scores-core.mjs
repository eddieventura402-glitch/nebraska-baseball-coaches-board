// Bored Games leaderboards. Shared by the Netlify function (Netlify Blobs) and the local test server (memory).
// Keeps the top 50 all-time and the top 50 of today (Central time) per game. Stores only: name, score, time.
export const MAX = { snake: 5000, bricks: 200000, merge: 400000, homerun: 30000, blackjack: 1000000, holdem: 10000 };
const clean = (s) => String(s || '').replace(/[^\p{L}\p{N} '\-_.!]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const BAD = /(fuck|shit|bitch|cunt|nigg|fag|dick|pussy|whore|slut|rape|nazi)/i; // keep names family-friendly
export const today = (now = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
const top = (list, row) => { const l = (list || []).filter(r => !(r.n === row.n && r.s <= row.s)); if (l.some(r => r.n === row.n && r.s > row.s)) return l; l.push(row); return l.sort((a, b) => b.s - a.s || a.t - b.t).slice(0, 50); };
// store: { get(key) -> obj|null, set(key, obj) }
export async function handle(store, method, query, body, now = Date.now()) {
  if (method === 'GET') {
    const g = query.get('g'); if (!MAX[g]) return { status: 400, json: { error: 'bad game' } };
    return { status: 200, json: { all: (await store.get('all/' + g)) || [], today: (await store.get('day/' + today(now) + '/' + g)) || [] } };
  }
  if (method !== 'POST' || !body) return { status: 400, json: { error: 'bad request' } };
  const g = String(body.g || ''), s = Math.floor(Number(body.s)); let n = clean(body.n);
  if (!MAX[g] || !Number.isFinite(s) || s <= 0 || s > MAX[g]) return { status: 400, json: { error: 'bad score' } };
  if (!n) return { status: 400, json: { error: 'bad name' } }; if (BAD.test(n)) n = 'Player';
  const row = { n, s, t: now }; // one row per name per board: only your best counts
  const all = top(await store.get('all/' + g), row); await store.set('all/' + g, all);
  const dk = 'day/' + today(now) + '/' + g; const day = top(await store.get(dk), row); await store.set(dk, day);
  return { status: 200, json: { all, today: day } };
}
export function memoryStore() { const m = new Map(); return { async get(k) { return m.get(k) ?? null; }, async set(k, v) { m.set(k, v); } }; }
