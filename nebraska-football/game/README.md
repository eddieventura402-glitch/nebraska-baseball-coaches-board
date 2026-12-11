# Game prototype (working title)
Three.js + TypeScript + Vite. Real-time, Roblox-style blocky players, one drive at a time.

    cd nebraska-football/game && npm install && npm run dev

Controls: WASD/arrows move, Space = juke or throw (offense) / dive tackle (defense). On phones: on-screen stick + button.
Offense: pick RUN or PASS. Defense: pick BLITZ, ZONE or MAN, then you control the defender nearest the ball (yellow ring).
Possession alternates; 4 quarters of 2:00 (clock runs on plays), halftime flips possession. CPU runs the other side.
Teams/colors/logos come from `public/data/schools.json` (built by `tools/build_schools.py` from the NSAA package).
Checks: `npm run typecheck`, `npm test`.

Known gaps: no kicking/PAT (TD = 7), no penalties/OT/35-pt running clock, simple CPU AI, no sound, no football-class filter, no settings.
