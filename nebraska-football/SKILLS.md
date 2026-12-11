# SKILLS.md: skills and MCP servers for Claude Code

All entries below were verified to exist on December 9, 2026 by checking the linked GitHub repos. Only verified items are listed.

## Verified skills / MCP servers
| Item | Type | What it's for | Milestones | Install |
|---|---|---|---|---|
| **frontend-design** (anthropics/skills) | Skill | Distinctive, polished UI instead of generic layouts; use for menus, scoreboard, pick-reveal styling | M1, M3, M6, M9 | `/plugin marketplace add anthropics/skills` then install plugin from the marketplace (https://github.com/anthropics/skills) |
| **webapp-testing** (anthropics/skills) | Skill | Playwright-based testing of local web apps, screenshots, checking behavior | M3-M10 (viewport checks) | same marketplace: https://github.com/anthropics/skills |
| **skill-creator** (anthropics/skills) | Skill | Create project-specific skills | M0, M2 | same marketplace: https://github.com/anthropics/skills |
| **canvas-design** (anthropics/skills) | Skill | Static visual art (posters, concept art) | Optional: art exploration, store graphics | same marketplace |
| **Supabase agent skills** (supabase/agent-skills) | Skills + Claude Code plugin | Supabase DB, Auth, Edge Functions, RLS, migrations, Postgres best practices | M5, M7, M8 | `npx skills add supabase/agent-skills` or plugin: `claude plugin marketplace add supabase/agent-skills` then `claude plugin install supabase@supabase-agent-skills` (https://github.com/supabase/agent-skills) |
| **Supabase MCP** (supabase/mcp) | MCP server | Let Claude inspect/manage the Supabase project (schema, migrations, logs, docs) | M5, M7, M8 | Hosted: `https://mcp.supabase.com/mcp` (use `?project_ref=<ref>&read_only=true` for read-only) (https://github.com/supabase/mcp) |
| **Netlify skills** (netlify/context-and-tools) | Skills + Claude Code plugin | netlify.toml, deploy contexts, headers, PWA caching, deploy CLI | M1, M10 | `npx @netlify/skills@latest add --agent claude-code`; plugin: `/plugin marketplace add netlify/context-and-tools` then `/plugin install netlify-skills@netlify-context-and-tools` (https://github.com/netlify/context-and-tools) |
| **Netlify MCP** (netlify/netlify-mcp) | MCP server | Manage Netlify sites and deploys from Claude | M10 | `npx -y @netlify/mcp` (https://github.com/netlify/netlify-mcp) |
| **Playwright MCP** (microsoft/playwright-mcp) | MCP server | Drive a browser to test UI at specific viewports | M3-M10 | `claude mcp add playwright npx @playwright/mcp@latest` (https://github.com/microsoft/playwright-mcp) |

Stack note (locked): Netlify hosting + Supabase backend. Don't use Netlify's database/identity skills for this project; they cover Netlify-hosted alternatives.

## Project-specific skills to create with skill-creator
1. **add-play**: Adds a play/concept to `data/plays.json` (id, concept, family, formations, variants, tags, matrix_offense_family, source). Then checks: unique id, formations exist in `data/formations.json`, matrix family exists in `data/matchup-matrix.json`, and if a new family is introduced it adds a full row of matchup cells (marked DESIGN DRAFT). Runs `npm run validate:data`.
2. **balance-test**: Runs the outcome simulator (`tools/balance-sim.ts`) for N games across tiers and CPU levels; compares neutral-tier averages to sourced targets (net pass 6.0 yds, rush ~4.3, sack ~6.9%, INT ~2.2%, FG% by distance bands); prints a pass/fail table for PLAYTEST.md.
3. Optional: **viewport-check** (screenshots at 390×844, 430×932, 1366×768 Chromebook) and **coppa-audit** (scans dependencies and network calls for third-party trackers, checks no free-text inputs besides filtered team name).

## Name
The game is **Coach Clash**. Wherever a skill or prompt refers to the game, use `GAME_NAME` from `src/config/game.ts`.
