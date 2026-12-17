// Bored Games: everything saved on this device (best scores, plays, badges, name, colour, sound).
const KEY = 'bg-v1';
const blank = () => ({ best: {}, plays: {}, badges: {}, name: '', skin: 'teal', sound: true, days: [] });
let S = blank();
try { S = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
export const store = {
  get: () => S,
  best: (g) => S.best[g] || 0,
  plays: (g) => S.plays[g] || 0,
  totalPlays: () => Object.values(S.plays).reduce((a, b) => a + b, 0),
  gamesPlayed: () => Object.keys(S.plays).filter(k => S.plays[k] > 0).length,
  hasBadge: (id) => !!S.badges[id],
  badgeCount: () => Object.keys(S.badges).length,
  // returns true if it's a new best
  record(g, score) {
    S.plays[g] = (S.plays[g] || 0) + 1;
    const d = new Date().toISOString().slice(0, 10); if (!S.days.includes(d)) { S.days.push(d); S.days = S.days.slice(-30); }
    const nb = score > (S.best[g] || 0); if (nb) S.best[g] = score; save(); return nb;
  },
  award(id) { if (S.badges[id]) return false; S.badges[id] = Date.now(); save(); return true; },
  set(k, v) { S[k] = v; save(); },
};
// Colours you unlock by earning badges. Games use the colour for "your" piece (snake, paddle, bat, ...).
export const SKINS = [
  { id: 'teal', name: 'Teal', c: '#2ee6c8', need: 0 },
  { id: 'sun', name: 'Sunset', c: '#ff8a1f', need: 3 },
  { id: 'pink', name: 'Neon Pink', c: '#ff4f9a', need: 6 },
  { id: 'violet', name: 'Violet', c: '#9b7bff', need: 9 },
  { id: 'gold', name: 'Gold', c: '#ffd23f', need: 13 },
  { id: 'rainbow', name: 'Rainbow', c: 'rainbow', need: 18 },
];
export const skinColor = (t = 0) => { const s = SKINS.find(x => x.id === S.skin) || SKINS[0]; return s.c === 'rainbow' ? 'hsl(' + ((t * 90) % 360) + ',95%,62%)' : s.c; };
// Badges every player can earn, on top of each game's own badges.
export const GLOBAL_BADGES = [
  { id: 'g-first', name: 'Bored No More', desc: 'Finish your first game', test: () => store.totalPlays() >= 1 },
  { id: 'g-four', name: 'Sampler', desc: 'Play 4 different games', test: () => store.gamesPlayed() >= 4 },
  { id: 'g-all', name: 'Completionist', desc: 'Play every game', test: (all) => all.every(g => store.plays(g) > 0) },
  { id: 'g-25', name: 'Regular', desc: 'Play 25 games', test: () => store.totalPlays() >= 25 },
  { id: 'g-100', name: 'Arcade Rat', desc: 'Play 100 games', test: () => store.totalPlays() >= 100 },
  { id: 'g-3days', name: 'Coming Back', desc: 'Play on 3 different days', test: () => S.days.length >= 3 },
];
