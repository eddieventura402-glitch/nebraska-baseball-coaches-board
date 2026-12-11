# Game prototype (working title)
Three.js + TypeScript + Vite. Real-time, Roblox-style blocky players, one drive at a time.

    cd nebraska-football/game && npm install && npm run dev

Controls: WASD/arrows to move, Space to juke (or throw on a pass), keys 1/2 pick Run/Pass. On phones: on-screen stick and button.
Teams/colors load from `public/data/schools.json` (placeholder entries until Eddie's NSAA list arrives).
Checks: `npm run typecheck`, `npm test`.

Known gaps (prototype): 11v11 not full, no kicking, no clock/quarters, simple defense AI, no sound, no menus/school picker.
