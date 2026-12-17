# Parked games (kept, not in the hub)

These games were built by the builder copies but are **not in the GAME NIGHT lobby** (Eddie, Dec 16: no casino games for now; Forehead Frenzy and Sled Dash replaced by Star Swarm). Nothing here is loaded by the app.

- `casino/` — Texas Hold'em + Blackjack (Builder 3): cards, rules, chip room, lobby/UI.
- `forehead/` — Forehead Frenzy (Builder 5). Its word lists stay in `js/games/wordlists.js` (shared with Doodle Dash).
- `sled/` — Sled Dash (Builder 6): sim, drawing, screens, CSS, bots and tests.
- `original-core-files/b3`, `b6` — those builders' versions of the shared core files (engine, TV, phone...). The casino and sled games were wired into these older copies, so use them as the reference for how each game hooked in.

To bring one back: copy its files into `js/`, `css/` and `tools/`, add it to `GAMES` in `js/engine.js` and to the lazy registry in `js/games/plugins.js` (how Star Swarm and Doodle Dash are wired), then follow the hooks in `original-core-files/`.
