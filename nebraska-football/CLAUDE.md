# CLAUDE.md: project instructions for Claude Code

> **READ FIRST: `NEBRASKA-ROBLOX-PIVOT.md`.** The game is now a Nebraska high school (NSAA) football game, Roblox-style look, real-time player control, real NSAA school names (text only, no logos, no student names). Where that file conflicts with the rules below (Phaser, 16-bit, fictional teams, server-resolved picks, no player control), the pivot file wins. Do not start M0 until Eddie confirms the open decisions in it.

You are building a standalone 90s 16-bit play-call football web game for Eddie. Read `GDD.md`, `TECH-SPEC.md`, `MILESTONES.md`, `SKILLS.md` first. Game data lives in `data/*.json`.

## Locked rules
1. **Stack (locked):** Phaser 3 (pin `~3.90.0`) + TypeScript + Vite, PWA; **Netlify** hosting; **Supabase** backend (auth, Postgres, realtime later, edge functions).
2. **Game name** is **Coach Clash**. Use only `GAME_NAME` from `src/config/game.ts` (`export const GAME_NAME = "Coach Clash"`).
3. **Data-driven:** plays, formations, defenses, matchups, distributions, kicking, unlocks, perks, styles, taunts, announcer lines, username word lists all load from `data/*.json`. Do not hard-code play lists.
4. **Server-side resolution:** picks are resolved only in Supabase edge functions. The client never receives the opponent's pick before both are locked. Never trust client-computed outcomes.
5. **Mobile-first:** design for 390 px and 430 px wide phones and low-end Chromebooks. Test at those sizes (see PLAYTEST.md). Touch targets ≥ 44 px.
6. **School WiFi safe:** no third-party ad networks, trackers, analytics SDKs, or chat. Only first-party + Supabase + Netlify.
7. **COPPA:** no emails or real names from kids; guest play first; generated usernames + PIN; preset taunts only; word filter on team names/usernames; logo builder only (no uploads). See PRIVACY-COPPA.md.
8. **No real NFL/college teams, players, logos or trademarks** in names, art, or copy.
9. **No purchases.** Earned coins only. Never pay-to-win.
10. **Deploys:** draft/preview deploys only until Eddie approves going live (DEPLOY.md).
11. **Numbers:** keep sourced stats and DESIGN ESTIMATE labels as they are in `data/`. Don't invent stats.

## Skills to use
See `SKILLS.md`. Short version:
- UI/visual polish: Anthropic **frontend-design**.
- Browser tests at 390/430 px: Anthropic **webapp-testing** and/or **Playwright MCP**.
- Backend: **Supabase agent skills** + **Supabase MCP**.
- Hosting/deploy config: **Netlify skills** + **Netlify MCP**.
- Create project skills with **skill-creator**: `add-play` (adds a play to `data/plays.json` and updates the matrix while keeping schema valid) and `balance-test` (runs the outcome sim and compares to targets).

## Working style
- Work milestone by milestone (MILESTONES.md). Each milestone has a paste-ready prompt and acceptance checks.
- Run `npm run typecheck`, `npm test`, and data validation (`npm run validate:data`) before calling a milestone done.
