# Pivot: Nebraska high school football, Roblox-style (supersedes the original handoff where they conflict)

Decided by Eddie, December 11, 2026:

| Topic | Old handoff | New direction |
|---|---|---|
| Theme | Fictional teams, NFL-calibrated | **Nebraska high school football (NSAA)** with **real NSAA schools** |
| Look | 90s 16-bit pixel art | **Roblox-style**: blocky avatars, bright chunky UI, simple low-poly stadium |
| Platform | Web / PWA | **Web / PWA (unchanged)**. Not built on Roblox itself |
| Control | Pick play, then auto-animate, no player control | **Real-time player control**: move, throw, catch, tackle, juke |
| Multiplayer | Async play-by-link, server-resolved picks | Needs **real-time netcode** (see below) |

## What this breaks in the old docs
- **GDD sec. 1-2, 7, 13** (16-bit look, "no player control", async link play) are superseded.
- **CLAUDE.md rule 1 (Phaser 3)**: Phaser is 2D. A Roblox look wants 3D blocky characters. Recommendation: **Three.js + TypeScript + Vite** (still a PWA, still Netlify). Eddie to confirm before M0.
- **CLAUDE.md rule 4 (server-side resolution of picks)** no longer fits real-time play. See "Multiplayer" below.
- **Matchup matrix / outcome-distributions**: they decide results from picks. In real-time play they become an **AI and tuning reference** (CPU play-calling, route/coverage assignments), not the result engine. Do not delete them; the play-call layer can stay as a "call a play, then run it" step.
- **Kicking, 4th-down, 2-pt data** are NFL numbers. For high school, replace with NFHS/NSAA rules and mark numbers **DESIGN ESTIMATE**. I could not find sourced high school FG%, PAT% or yards-per-carry in a quick search, so none are invented here.

## Nebraska content (verified vs. still to verify)
Found in NSAA sources:
- Football classes: **A, B, C1, C2, D1, D2, D6** (a 2026 timeline also lists D3). Source: NSAA football timeline, https://secure.nsaahome.org/textfile/fbl/fbtimeline.pdf
- **35-point running clock** applies to varsity regular season, playoff and state games in six-, eight- and eleven-man. Source: https://secure.nsaahome.org/textfile/fbl/runningclock.pdf
- Class A playoffs: top 16 by wild card points (Sept 2025 board change). Source: https://hurrdatsports.com/nebpreps/football/nsaa-board-approves-class-a-football-schedule-changes/

NOT found, verify in the NSAA football manual (https://secure.nsaahome.org/textfile/fbl/fbmanual.pdf) before coding: quarter length, regular-season game counts per class, when the running clock starts, 6-man and 8-man field sizes and rules, overtime format. 11-man, 8-man and 6-man are different games; **v1 should ship 11-man only**, with 8-man next.

## Real schools: guardrails
- Use **school names, towns, colors and mascot names as text** only. **No school logos, wordmarks or photos** without written permission. Build logos with the logo builder.
- **No real student/player names, rosters or photos.** Players are generic avatars. Kids' accounts stay anonymous (generated usernames), per PRIVACY-COPPA.md.
- Add a visible disclaimer: unofficial fan game, not affiliated with or endorsed by the NSAA or any school. Get a legal read before launch; schools and the NSAA may object, and a game aimed at kids raises the bar.
- Build `data/schools.json` (name, town, class, colors, mascot) from the official NSAA classification list. Do not type it from memory.

## Multiplayer for real-time play
- Netlify can't host websockets; Supabase Realtime can carry lightweight state but not a physics sim.
- Recommended order: **v1 vs CPU and same-device 2-player**, then **online head-to-head** on a small authoritative server (e.g. Colyseus on Fly.io or similar), server owns ball, scoring and tackles. Client prediction only for the local player.
- Keep **preset taunts only, no chat**, and no third-party trackers.

## Open decisions for Eddie
1. Confirm **Three.js** over Phaser.
2. Single-player first, or online first?
3. Control scheme: tap/drag on phones (virtual stick plus 2-3 buttons) and keyboard/gamepad on Chromebooks. Roblox-style football on mobile needs a very simple scheme.
4. Game name: "Coach Clash" no longer fits a player-controlled game. Pick a new name, then re-run the trademark screen.

## Update: NSAA school data received (Dec 2026)
- 308 NSAA member schools, mascots and colors loaded into `game/public/data/schools.json` via `game/tools/build_schools.py`. Raw CSV and gap report: `data/nsaa/`.
- **The class column in the package is the 2026-27 BASKETBALL class**, not football. `footballClass` is empty until the NSAA football classification is added (A, B, C1, C2, D1, D2, D6).
- Logos are resized to 192 px. 257 of 308 are used. Logos flagged in `missing.txt` (looks like pro/college clip art, shared stock art, another school's art, wordmark banners) are **disabled** (`logoOk: false`) and fall back to colors and mascot text. 14 schools have no logo at all.
- Logos still need written permission before public launch.

## Update: NSAA football classes 2026 & 2027 (official PDF, posted 12.15.25)
- Source: https://nsaa-static.s3.amazonaws.com/textfile/fbl/2627class.pdf (copy in `data/nsaa/`). 247 teams: A 36, B 23, C1 27, C2 29 (11-man); D1 29, D2 33, D3 37 (8-man); D6 33 (6-man).
- D3 is a new class not in the older NSAA material. 8-man and 6-man are not built yet; those teams play the 11-man game for now.
- Co-op teams use the lead school's colors, mascot and logo (`data/nsaa/football-aliases.json`, hand-mapped; please check them).
- The picker now has a class filter.
