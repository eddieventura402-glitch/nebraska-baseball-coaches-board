# Tech Spec

## 1. Stack (LOCKED by Eddie)
- **Frontend:** Phaser 3 + TypeScript + Vite. npm `phaser` latest 3.x is **3.90.0** (npm `latest` tag now points to 4.2.1, so pin `"phaser": "~3.90.0"`). 
- **PWA:** installable / add-to-home-screen (manifest + service worker via `vite-plugin-pwa`).
- **Hosting:** **Netlify** static hosting (draft deploys / previews for review).
- **Backend:** **Supabase**: Auth (anonymous/guest), Postgres, Realtime (later/live), **Edge Functions** that resolve picks server-side.
- No third-party ad networks, analytics trackers, or chat SDKs.

### Free-tier limits (checked December 9, 2026)
| Service | Free tier | Source |
|---|---|---|
| Supabase Free | $0; 50,000 monthly active users; 500 MB database; 5 GB egress (+5 GB cached); 1 GB file storage; Realtime 200 concurrent peak connections, 2 million messages/month; Edge Functions 500,000 invocations; **free projects pause after 1 week of inactivity**; limit of 2 active projects | https://supabase.com/pricing |
| Netlify Free | $0 forever; **300 credit limit per month**; production deploys 15 credits each; bandwidth 20 credits per GB; web requests 2 credits per 10k | https://www.netlify.com/pricing/ |

Implications (design notes): keep assets small (pixel art, compressed audio); cache static files via service worker; the 1-week pause means a quiet pre-launch project may pause, so plan a keep-alive or upgrade before launch. Netlify's 300 credits ≈ 20 production deploys/month, so use draft/preview deploys for reviews.

## 2. Architecture
```
[Phaser PWA on Netlify] --supabase-js--> [Supabase Auth | Postgres (RLS) | Edge Functions]
                                                      ^
                                  pick resolution runs ONLY in edge functions
```
- Client never sees the opponent's pick until both are locked. The client sends its own pick to `submit-pick`; the server stores it and, when both picks exist, resolves the play and returns the result + animation script.
- CPU games: CPU pick is generated server-side too (keeps one code path).

## 3. Data model (Postgres)
| Table | Key columns |
|---|---|
| `profiles` | id (uuid = auth.users.id), username (unique, generated), pin_hash, recovery_code_hash, parent_email (nullable, optional, adults/parents only), coach_level, xp, coins, is_guest, created_at, last_seen_at |
| `teams` | id, owner_id → profiles, name (filtered), logo_json (shape, colors, mascot ids), uniform_json, field_id |
| `ratings` | profile_id, qb, rb, wr1, ol, dl, lb, db, k (int 40-99), perks jsonb |
| `playbooks` | id, owner_id, name, offense_plays jsonb, defense_calls jsonb, style_offense, style_defense |
| `unlocks` | profile_id, item_type (formation/concept/variant/front/style/cosmetic), item_id, unlocked_at |
| `matches` | id, mode (cpu/link/ranked/season), length (drive/season_game), fair_mode bool, status, home_id, away_id (null if CPU), cpu_level, score_home, score_away, quarter, clock, possession, ball_on, down, distance, weather, wind_mph, invite_code, turn_deadline_at, seed, created_at |
| `plays` (play log) | id, match_id, play_no, offense_id, offense_pick jsonb (concept, formation, variant, protection), defense_pick jsonb (front, call), tier, yards, result_type (gain/sack/int/fumble/td/...), resolved_at |
| `picks_pending` | match_id, play_no, player_id, pick jsonb (encrypted at rest not needed; protected by RLS: only owner + server), locked_at |
| `tendencies` | profile_id, scope (opponent/all), run_pct, pass_pct, concept_counts jsonb, side_counts jsonb, updated_at |
| `seasons_ranked` | id, month, starts_at, ends_at |
| `rankings` | season_id, profile_id, rating, wins, losses, rank |
| `season_mode` | id, profile_id, game_no, opponent_json, result, playoff_round |
| `transfer_codes` | code_hash, profile_id, expires_at, used_at |
| `taunts_log` | match_id, sender_id, taunt_id (preset only), sent_at |

RLS: players read only their own profile/teams/playbooks; match participants read the match and resolved plays; **`picks_pending` is readable only through edge functions (no direct client select of opponent rows)**.

## 4. API / edge functions
| Function | Purpose |
|---|---|
| `guest-start` | Create anonymous Supabase user + profile |
| `save-team` | After first game: claim generated username + PIN; upgrade guest |
| `username-options` | Return 3 generated usernames (word lists + profanity check) |
| `transfer-create` / `transfer-redeem` | 6-char / QR transfer code to move devices |
| `match-create` | Create CPU, link, ranked, season match; returns invite link/code |
| `match-join` | Join by link/friend code |
| `submit-pick` | Store locked pick; if both present, call resolver |
| `resolve-play` (internal) | Server-only outcome engine (below) |
| `kick-resolve` | Server checks kick meter inputs (tap timings) and block tap; returns result |
| `turn-timeout` | Scheduled (pg_cron) job: auto-pick after 15 s in live-ish CPU; forfeit async matches after 24 h |
| `leaderboard` | Ranked monthly leaderboard |
| `taunt-send` | Accept only preset taunt ids |

## 5. Pick-resolution engine (server-side)
Pseudocode:
```
function resolvePlay(off, def, ctx):
  oFam = plays[off.concept].matrix_offense_family
  dFam = defenses[def.call].matrix_defense_family
  tier = matrix[oFam][dFam]                       # BW W N L D  (offense POV)
  tier = applyBlockingVsBlitz(tier, off.protection, defenses[def.call].blitz_side)
  tier = applyRepeatPenalty(tier, ctx.offenseHistory, ctx.defenseHistory)
  tier = applyStylePerks(tier, off.style, def.style, ctx)
  dist = outcomeDistributions[playKind(off)][tier]   # run | pass
  rng  = seededRng(ctx.matchSeed, ctx.playNo)        # reproducible
  outcome = sample(dist, rng)                        # yards, sack, int, fumble, complete
  outcome = applyRatings(outcome, ctx.ratings)       # +/- up to 3 yds; sack/int tweaks
  outcome = clampToField(outcome, ctx.ballOn)
  return { tier, outcome, animationScript: buildAnimation(off, def, outcome) }
```

Blocking vs blitz (DESIGN ESTIMATE):
| Protection | Blitz side same | Blitz side opposite | Middle / A-gap | No blitz |
|---|---|---|---|---|
| Block left | +1 tier if blitz left | -1 tier if blitz right | 0 | 0 |
| Block right | +1 tier if blitz right | -1 tier if blitz left | 0 | 0 |
| Max protect | +1 tier vs any blitz; completions -1 yd | same | +1 | -0.5 yd on passes |

Tier step order: D < L < N < W < BW (clamped).

### Outcome distributions per tier (DESIGN ESTIMATE; neutral calibrated to sourced stats)
From `data/outcome-distributions.json` (200k simulated plays per tier):

| Kind | Tier | Mean yds | Sack % | INT % | Fumble % | 15+ yd % |
|---|---|---|---|---|---|---|
| Pass | BW | 11.97 | 3.0 | 1.0 | 0.5 | 43.1 |
| Pass | W | 8.73 | 5.0 | 1.4 | 0.6 | 29.8 |
| Pass | N | 5.98 | 7.0 | 2.0 | 0.7 | 18.2 |
| Pass | L | 3.25 | 10.1 | 2.9 | 0.9 | 8.4 |
| Pass | D | 0.89 | 15.0 | 4.3 | 1.2 | 1.8 |
| Run | BW | 7.99 | – | – | 0.6 | 9.6 |
| Run | W | 6.00 | – | – | 0.7 | 3.0 |
| Run | N | 4.30 | – | – | 0.8 | 0.5 |
| Run | L | 2.51 | – | – | 1.0 | 0.0 |
| Run | D | 0.79 | – | – | 1.4 | 0.0 |

Calibration sources: net yards per pass play 6.0 (2023, https://neilpaine.substack.com/p/will-passing-still-be-king-in-2024); yards per carry 4.20/4.44/4.36 (2023/24/25), sack rate 7.1/6.9/6.9%, INT 2.3/2.2/2.2% (https://nfl-analytics-pbp.netlify.app/trends).

### Rating modifiers (DESIGN ESTIMATE)
- ratingDiff = offenseUnit - defenseUnit for the relevant matchup (OL-DL for sacks/run, WR1-DB for passes, RB-LB for runs, QB for completion).
- yards += clamp(ratingDiff * 0.04, -3, +3)
- sackProb += clamp(-ratingDiff * 0.002, -0.03, +0.03)  (OL vs DL)
- intProb  += clamp(-(DB rating - QB rating) * 0.0004, -0.01, +0.01)
- Fair mode: all ratings = 70 for both sides.

## 6. CPU AI and tendency learning
- Base: sample from a mixed strategy over unlocked calls, weighted by expected tier against the player's tendency distribution.
- Tendency model: exponentially weighted counts of the player's offense concept families and sides (decay 0.85 per play, DESIGN ESTIMATE).
- Difficulty (DESIGN ESTIMATE):
  - Rookie: 70% random legal call, 30% best-response; no tendency learning.
  - Pro: 50/50; light tendency learning.
  - All-Pro: 25% random; tendency learning.
  - Legend: picks near-optimal counter to predicted tendency; adds bluff (occasional counter-counter).
- CPU offense mirrors this, and respects the repeat-play penalty.

## 7. Async turns, matchmaking, anti-cheat
- **Async link play:** each side locks a pick; server resolves when both locked. **24 h turn timer**; if exceeded → forfeit (LOCKED). Reminder is in-app only (no email to kids).
- **Matchmaking:** friend codes for friends; random queue bucketed by coach level ±3 (DESIGN ESTIMATE). Ranked uses rating bands that widen with wait time.
- **Anti-cheat:** server-side resolution, seeded RNG stored server-side; picks in `picks_pending` never exposed to the other client; rate-limit pick submissions; validate picks against the player's unlocked playbook; kick meter tap timings validated for plausibility (monotonic timestamps).
- Realtime (later): use Supabase Realtime broadcast for live matches after v1.

## 8. Performance targets (DESIGN TARGETS)
- Low-end Chromebook: 60 fps target, 30 fps floor; initial load < 3 MB compressed; no WebGL-only dependency (Phaser AUTO renderer with Canvas fallback).
- Phones 390×844 and 430×932 (CSS px): portrait-first menus; game field supports landscape and portrait with letterboxing; touch targets ≥ 44 px.
- Integer pixel scaling (`pixelArt: true`, `roundPixels: true`), base resolution 384×216 scaled.

## 9. Offline and save behavior
- Guest progress stored locally (IndexedDB) and synced when signed in.
- Service worker caches app shell, sprites, audio for offline vs-CPU play; online features (link play, ranked) need network and show a clear offline message.
- Stay signed in via Supabase session in local storage; transfer code moves account.

## 10. Name
Game name: **Coach Clash**, from the single config constant `GAME_NAME` in `src/config/game.ts`. The PWA manifest name, page title and share text read from it.
