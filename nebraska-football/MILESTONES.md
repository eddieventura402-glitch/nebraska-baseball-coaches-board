# MILESTONES.md: build plan (M0 → v1 launch)

Each milestone has a paste-ready prompt for Claude Code and acceptance checks. Skills callouts refer to SKILLS.md. Nothing goes live without Eddie's OK.

## M0: Setup
**Skills:** skill-creator; Supabase agent skills (later); Netlify skills (later).
**Prompt:**
> Set up a new project: Vite + TypeScript + Phaser 3 (pin `phaser` to `~3.90.0`). Add `vite-plugin-pwa` with a manifest that reads the game name from `src/config/game.ts` (`export const GAME_NAME = "Coach Clash"`). Copy the handoff `data/` folder into the repo and add `npm run validate:data` that parses every JSON and checks cross-references (plays→formations, plays/defenses→matrix families, ladder levels 1-50). Add Vitest, ESLint, Prettier. Use skill-creator to create two project skills: `add-play` and `balance-test` as described in SKILLS.md. No third-party analytics or trackers.

**Acceptance:** `npm run dev` shows a blank Phaser canvas; `npm run validate:data` passes on all JSON; GAME_NAME ("Coach Clash") used in manifest/title; skills exist under `.claude/skills/`.

## M1: Art pipeline and shell UI
**Skills:** frontend-design; webapp-testing / Playwright MCP.
**Prompt:**
> Build the app shell: title screen, main menu (Play vs CPU, Link Play, Season, Playbook, Team Builder, Settings), and a broadcast-style scoreboard component, in 16-bit style per ART-STYLE.md. Use integer scaling, base 384×216. Make it portrait-first on phones; verify at 390×844 and 430×932 and on a 1366×768 Chromebook viewport with screenshots.

**Acceptance:** All menu screens reachable; no clipped text at 390/430; 60 fps on desktop; pixel art crisp (no blur).

## M2: Data + outcome engine (pure TypeScript, shared client/server)
**Skills:** add-play, balance-test project skills.
**Prompt:**
> Implement the pick-resolution engine from TECH-SPEC.md section 5 as a pure, deterministic module with seeded RNG: matchup tier lookup (`data/matchup-matrix.json`), blocking-vs-blitz, repeat-play penalty, ratings modifier, sampling from `data/outcome-distributions.json`. Write unit tests. Run the balance-test skill to compare neutral-tier averages with sourced targets.

**Acceptance:** Same seed → same result; neutral pass ≈ 6.0 yds, neutral run ≈ 4.3, sack ≈ 7%, INT ≈ 2%; tests cover tier steps and clamps.

## M3: Core loop vs CPU (one drive)
**Skills:** frontend-design; webapp-testing/Playwright MCP.
**Prompt:**
> Build the core loop for a one-drive quick game vs CPU: pick phase with 15 s timer (offense: play + protection block left/right/max protect; defense: call), reveal screen with slow-mo flip, auto-animated play on a tilted field (no player control), result card, tendency stats panel for both players, repeat-play penalty. CPU Rookie level only for now.

**Acceptance:** A full drive can be played start to finish; timer auto-picks at 0; tendency stats update; works at 390/430 px.

## M4: Kicking
**Prompt:**
> Implement the 3-tap power/accuracy kick meter for FG, PAT, punt, kickoff per `data/kicking.json`. Show wind on screen, shrink sweet spot with distance, slightly faster meter in clutch moments, and give the defense one timing tap to try a block. Calibrate make rates to the 2024 NFL bands.

**Acceptance:** Simulated average-player FG% within ±3 pts of 97.1 / 94.3 / 76.7 / 69.9 by band; PAT ≈ 95.8%; block tap works.

## M5: Accounts (guest → saved team)
**Skills:** Supabase agent skills; Supabase MCP.
**Prompt:**
> Set up Supabase (local first with CLI). Implement guest play via anonymous auth, then after the first game a one-tap "Save team": choose from 3 generated football usernames (`data/username-wordlists.json`, filtered) plus a short PIN. Stay signed in. Add transfer code (QR or 6 chars), recovery code, optional parent email, optional Google/Apple sign-in for adults. Never ask kids for email or real name. Apply RLS.

**Acceptance:** Guest can play instantly; save flow ≤ 2 taps after username choice; transfer works across browsers; RLS blocks reading other users' profiles.

## M6: Playbook builder, unlocks, progression
**Prompt:**
> Build the playbook builder (custom offense/defense playbooks from unlocked items), audibles, trick plays, coach level 1-50 unlock ladder (`data/unlock-ladder.json`), XP for player ratings (QB, RB, WR1, OL, DL, LB, DB, K), milestone perks (`data/perks.json`), earned coins, cosmetics, fair vs leveled mode.

**Acceptance:** Locked items can't be picked; ladder unlocks match JSON; fair mode equalizes ratings.

## M7: Link play (async) + server-side resolution
**Skills:** Supabase agent skills; Supabase MCP.
**Prompt:**
> Move resolution server-side into Supabase edge functions (`submit-pick`, `resolve-play`). Implement play-by-link async matches with 24 h turn timer and forfeit after that, friend codes, preset taunts only (`data/taunts.json`). Ensure the opponent's pending pick is never readable by the client.

**Acceptance:** Two browsers can play a link match; inspecting network traffic shows no opponent pick before resolution; forfeit job works.

## M8: Season mode, CPU levels, ranked
**Prompt:**
> Add season mode (10 games + playoffs, 4 short quarters), CPU levels Rookie/Pro/All-Pro/Legend with tendency learning, ranked with monthly seasons and leaderboards, random matchmaking by level.

**Acceptance:** Season progresses and ends with playoffs; CPU Legend counters tendencies more than Rookie (show sim results); leaderboard lists ranked players.

## M9: Onboarding, audio, feel
**Skills:** frontend-design.
**Prompt:**
> Add the interactive first drive with a coach guide. Wire audio from `audio/`: big-moment announcer lines, 12 SFX, menu theme. Add screen shake on big hits, slow-mo reveal, TD replay, snow/weather games.

**Acceptance:** First-time user completes guided drive; announcer only on big moments; mute toggles work.

## M10: Hardening + v1 launch (draft first)
**Skills:** Netlify skills; Netlify MCP; webapp-testing/Playwright MCP.
**Prompt:**
> Run PLAYTEST.md checklist: balance, school-WiFi/Chromebook, 390/430 px. Audit dependencies for third-party trackers. Configure Netlify for the static PWA. Create a **draft/preview deploy** and share the preview link with Eddie. Do not publish to production until Eddie approves.

**Acceptance:** All PLAYTEST checks pass; preview deploy reviewed by Eddie; production deploy only after explicit OK.
