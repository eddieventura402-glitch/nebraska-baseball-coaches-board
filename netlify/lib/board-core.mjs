// GAME NIGHT room board: open rooms check in here, finished games get counted.
// Shared by the Netlify function (board.mjs, stored in Netlify Blobs) and the local test server (memory store).
// Stores only: room code, the host's first name, player count, current game, PIN yes/no, and a timestamp.
// A room shows in the public list ONLY if its host turned on "Public list". Every live room counts toward "rooms open".
const GAMES = new Set(['trivia', 'swarm', 'doodle', 'hop', 'rally', 'golf', 'hockey', 'quickdraw', 'rope', 'balloon', 'papertoss']);
const LIVE_MS = 50000;        // a room that hasn't checked in for 50 s is gone
const CLEAN_MS = 10 * 60000;  // forget it completely after 10 min
const clean = (s, n) => String(s || '').replace(/[^\p{L}\p{N} '\-]/gu, '').trim().slice(0, n);
export const today = (now = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

// store: { get(key) -> obj|null, set(key, obj), del(key), list(prefix) -> [keys] }
export async function handle(store, method, body, now = Date.now()) {
  if (method === 'GET') {
    const rooms = [], open = [];
    for (const k of await store.list('room/')) {
      const r = await store.get(k); if (!r) continue;
      if (now - r.at > CLEAN_MS) { await store.del(k); continue; }
      if (now - r.at > LIVE_MS || r.closed) continue;
      open.push(r); if (r.listed && r.phase !== 'results' && r.players < 8) rooms.push({ code: r.code, host: r.host, players: r.players, game: r.game, phase: r.phase, pin: !!r.pin });
    }
    const gamesToday = (await store.list('played/' + today(now) + '/')).length;
    rooms.sort((a, b) => b.players - a.players);
    return { status: 200, json: { open: open.length, gamesToday, rooms: rooms.slice(0, 30) } };
  }
  if (method !== 'POST' || !body || typeof body !== 'object') return { status: 400, json: { error: 'bad request' } };
  const code = String(body.code || ''); if (!/^[A-Z]{4}$/.test(code)) return { status: 400, json: { error: 'bad code' } };
  if (body.type === 'room') {
    if (body.closed) { await store.del('room/' + code); return { status: 200, json: { ok: true } }; }
    const r = { code, host: clean(body.host, 14) || 'Host', players: Math.max(0, Math.min(8, body.players | 0)), game: GAMES.has(body.game) ? body.game : 'trivia',
      phase: ['lobby', 'howto', 'play', 'trivia', 'results'].includes(body.phase) ? body.phase : 'lobby', listed: !!body.listed, pin: !!body.pin, at: now };
    await store.set('room/' + code, r); return { status: 200, json: { ok: true } };
  }
  if (body.type === 'played') {
    if (!GAMES.has(body.game)) return { status: 400, json: { error: 'bad game' } };
    await store.set('played/' + today(now) + '/' + code + '-' + now + '-' + Math.random().toString(36).slice(2, 6), { game: body.game, at: now });
    return { status: 200, json: { ok: true } };
  }
  return { status: 400, json: { error: 'bad type' } };
}
// In-memory store for local testing.
export function memoryStore() {
  const m = new Map();
  return { async get(k) { return m.get(k) ?? null; }, async set(k, v) { m.set(k, v); }, async del(k) { m.delete(k); }, async list(p) { return [...m.keys()].filter(k => k.startsWith(p)); } };
}
