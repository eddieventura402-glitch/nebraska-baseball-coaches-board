# Game Design Document (spec): Coach Clash

Status: design spec for Claude Code to build from. Prepared December 9, 2026 (Central Time). Research only; nothing playable was built.
Locked decisions from Eddie are marked **LOCKED**. Numbers marked **SOURCED** cite a real source. Everything else numeric is a **DESIGN ESTIMATE** or **DESIGN DRAFT** to tune in playtesting.

## 0. Name (LOCKED: Coach Clash)
Eddie picked **Coach Clash**. The game name lives in one config constant: `src/config/game.ts` → `export const GAME_NAME = "Coach Clash"`. Never hard-code the name anywhere else (title screen, PWA manifest, page title, share text all read this constant). Suggested domain: **playcoachclash.com** or **coachclash.app**. As of 8:28 PM CT on December 9, 2026, both returned "not found" on RDAP, so neither is registered yet. coachclash.com is registered by someone else and doesn't load a site. Nothing has been registered. A real trademark clearance is still required before buying a domain (see the screen in LEGAL-CHECKLIST.md).

## 1. Game and look (LOCKED)
- Standalone play-call football **web game**, 90s **16-bit SNES/Genesis style**, between the feel of Tecmo and Madden.
- Audience: **all ages**, including kids at school on **Chromebooks and phones**. Must work on **school WiFi**: **no third-party ad networks, trackers or chat**.
- Never use real NFL or college teams, players, logos or trademarks. Fictional teams only.

## 2. Core loop (LOCKED)
One play = one round:
1. **Pick phase (15 s timer).** Offense secretly picks a **play** plus **protection** (block left, block right, max protect). Defense secretly picks a **call** (front + coverage or pressure).
2. **Reveal.** Both picks flip up (slow-mo reveal sting).
3. **Animate.** The play **auto-animates with no player control**. Pure strategy.
4. **Resolve.** Outcome = matchup matrix tier + player ratings + blocking side vs blitz side + weighted luck.
5. **Result card.** Yards, down/distance update, tendency stats update for both players.

**Pick timer:** 15 s. If a player doesn't lock a pick, auto-pick a random unlocked play from their playbook (DESIGN ESTIMATE).

**Repeat-play penalty / tendency exploit (LOCKED):** discourage spamming one play.
- DESIGN ESTIMATE: if the offense calls the same concept on consecutive plays, shift the tier one step toward the defense for each repeat after the first (max two steps). Defense repeats get a smaller symmetric effect (one step toward offense).
- **Tendency stats are shown to both players** (run/pass %, most-called concept, favorite side) over the last 10 plays and the game.

## 3. Outcome model
- Matchup tiers (offense point of view): **BW, W, N, L, D**. Matrix: `data/matchup-matrix.json` (DESIGN DRAFT).
- Per-tier distributions: `data/outcome-distributions.json` (DESIGN ESTIMATE; neutral tier calibrated to sourced NFL averages: net yards per pass play 6.0, yards per carry about 4.2-4.4, sack rate about 6.9%, INT rate about 2.2%).
- **Blocking side vs blitz side (DESIGN ESTIMATE):** if the offense blocks toward the side the blitz comes from, move one tier toward offense; if it blocks away, one tier toward defense; max protect moves one tier toward offense vs any blitz but loses some pass-yard upside (about -1 yd on completions).
- **Ratings modifier (DESIGN ESTIMATE):** compare relevant unit ratings (OL vs DL, WR1 vs DB, RB vs LB, QB) and add up to +/-3 yards and small sack/INT changes. See TECH-SPEC.md.
- **Weighted luck:** sample from the tier distribution; seed stored server-side for replays.

## 4. Playbook (LOCKED: deep, build-your-own)
- 12 formations, 48 offensive concepts, variants (flip, motion, RPO, hot route, play-action) → **772** offense play combinations counted in the research doc. Defense: 8 fronts × 10 coverages + 11 pressures → **144** packages.
- Players build custom playbooks from unlocked content; playbook slots grow with coach level (ladder).
- **Audibles:** limited slots (start 1). Audible changes the play or protection before the snap; for v1 the audible is chosen in the pick phase, not after reveal.
- **Trick plays:** included with legality notes; fumblerooski excluded.
- **4th-down and 2-pt decisions:** offense chooses punt / FG / go; after TD chooses PAT / 2-pt. Real reference: 4th-down conversion 56.8% (2024 NFL); 2-pt 41% (2024 NFL).
- **QB/RB styles:** arm, speed, power. **Juke, spin, stiff arm, speed burst, hurdle, break tackle** are ratings/perks that modify results automatically, never buttons.

## 5. Kicking (LOCKED)
- Classic **3-tap power + accuracy meter** for FG, PAT, punt and kickoff.
- **Wind** shown on screen; **sweet spot shrinks with distance**; meter **speeds up slightly in clutch** moments.
- **Defense gets one timing tap** to try a block.
- Calibrate to sourced 2024 NFL kicking: FG 97.1% (<30), 94.3% (30-39), 76.7% (40-49), 69.9% (50+); PAT 95.8%; punt gross 47.3 / net 41.1; kickoff avg 63.9 yds. Data: `data/kicking.json`.

## 6. Rules (LOCKED)
- Simple rules, **no penalties** to start.
- **Turnovers are rare and clean** (INT or fumble ends the drive/changes possession cleanly; no weird return chains in v1).
- **Overtime:** sudden death with **one drive each**. If still tied after both drives, repeat (DESIGN ESTIMATE: cap at 3 rounds then tie allowed in friend games; decide later).

## 7. Game lengths and modes (LOCKED)
- **Quick and friend games:** one drive each, about 3 min.
- **Season games:** 4 short quarters (DESIGN ESTIMATE: 2-minute quarters, clock runs only on play resolution + fixed 20 s per play).
- **Season mode:** 10 games + playoffs.
- **CPU difficulty:** Rookie, Pro, All-Pro, Legend. CPU **learns player tendencies**.

## 8. Progression (LOCKED)
- **XP leveling** for player ratings (QB, RB, WR1, OL, DL, LB, DB, K).
- **Perks at milestones** (`data/perks.json`, DESIGN SUGGESTIONS).
- **Coach level 1-50** unlocks plays, formations and styles (`data/unlock-ladder.json`, DESIGN DRAFT).
- **Team cosmetics:** uniforms, field, logos.
- **Earned coins only, no purchases.**
- **Fair mode (equalized ratings) plus leveled mode.**

## 9. Teams (LOCKED)
- Create your own **team name and logo**. Names go through a **word filter**. Logos come from a **builder** (shapes, colors, mascots); **no uploads**.

## 10. Multiplayer (LOCKED)
- **v1: play-by-link, async, 24 h turn timer, forfeit after that.**
- **Friend codes** plus **random matchmaking by level**.
- **Ranked** with **monthly seasons** and **leaderboards**.
- **Live online comes later.**
- **Picks resolved server-side** so they can't be peeked or cheated.
- **No free chat.** Preset taunts only ("Nice call", "Run it back"). `data/taunts.json`.

## 11. Accounts (LOCKED: easy, COPPA-safe, no emails or real names from kids)
- **Play instantly as a guest.**
- After the first game, **one tap saves the team**: pick a generated football username from word lists (e.g. BlitzKing482) + a **short PIN**.
- **Stay signed in.**
- Move devices with a **QR or 6-character transfer code**.
- **Recovery code** plus an **optional parent email**.
- **Optional Google/Apple sign-in for adults.**

## 12. Onboarding (LOCKED)
- Interactive **first drive with a coach guide** (tooltip coach character explains pick, protection, reveal, result).

## 13. Audio and feel (LOCKED)
- Announcer only calls **big moments** (TD, sack, pick, ...). Starter pack: `audio/announcer/`.
- **Original 16-bit soundtrack.** Starter menu theme: `audio/music/menu_theme.mp3`.
- Feel: **screen shake on big hits, slow-mo reveal, TD replay, snow and weather games, broadcast scoreboard.**

## 14. v1 scope (LOCKED)
vs CPU, link play, season, accounts.

## 15. Launch and money (LOCKED)
- **Quiet launch**, grows by word of mouth.
- **Money later:** direct sponsor slots ("Drive presented by ..."), **never pay-to-win**. Sponsor slots are not in v1.

## 16. Screens
See ART-STYLE.md for the full screen list.
