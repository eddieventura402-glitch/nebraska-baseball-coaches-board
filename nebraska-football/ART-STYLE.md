# ART-STYLE.md: 16-bit look

Concept images (generated, fictional teams, no real logos):
- `art/concept-mid-snap.jpg`: mid-snap on a tilted field with broadcast scoreboard. Note: the sideline banners in this image read "PIXEL BOWL '94" and "GRIDIRON GLORY"; these banners are **placeholders**. The title screen and any in-game branding should read **COACH CLASH**.
- `art/concept-pick-reveal.jpg`: pick-reveal screen (offense card vs defense card, "BIG WIN!"). The small helmet icons on the cards are generic.
- `art/concept-kick-meter.jpg`: kick meter, snow game, wind indicator.
- `art/concept-team-builder.jpg`: team builder (shape, colors, mascot, helmet/jersey preview). Portrait layout.

## Palette (DESIGN DRAFT, 32 colors inspired by 16-bit consoles)
| Role | Hex |
|---|---|
| Field green light | #3E9B3E |
| Field green dark | #2E7D32 |
| Yard lines / white | #F4F4F4 |
| End zone / accent red | #D62828 |
| Navy UI background | #0B1B3F |
| UI panel | #142A5C |
| Gold highlight | #FFD23F |
| Orange | #F77F00 |
| Cyan | #29C5F6 |
| Skin tone light | #F1C27D |
| Skin tone dark | #8D5524 |
| Outline / black | #101018 |
| Shadow | #1E1E2A |
| Snow / silver | #DDE6F0 |
Team colors come from the team builder's swatch set (10 colors).

## Sprite sizes (base resolution 384×216, integer-scaled)
| Asset | Size |
|---|---|
| Player (field) | 16×24 px |
| Player big (TD celebration / close-ups) | 32×48 px |
| Ball | 6×4 px |
| Field tile | 16×16 px |
| UI icons | 16×16 px |
| Logo builder parts | 64×64 px |
| Play-card diagram | 96×72 px |

## Animation frame list (per player sprite, per direction: up/down/side; mirror side)
| Action | Frames |
|---|---|
| Idle stance | 2 |
| Pre-snap set | 1 |
| Run | 4 |
| Sprint | 4 |
| Pass drop-back | 3 |
| Throw | 3 |
| Catch | 2 |
| Block (engage) | 3 |
| Tackle / hit | 3 |
| Tackled / fall | 3 |
| Juke / spin (cosmetic replay only) | 3 |
| Dive | 2 |
| Celebrate (TD) | 4 |
| Kick (FG/punt/kickoff) | 4 |
| Holder kneel | 1 |
Other: ball flight (rotation 4), referee signal (2), crowd wave (2), snow particles, card flip reveal (6).

## Field and scoreboard
- Tilted 3/4 view field (as in mid-snap concept), alternating light/dark green 5-yard stripes, white yard lines and numbers, end zones in team color with fictional team name.
- Broadcast scoreboard strip at top: team abbrev (3 letters) + score, quarter, clock, down & distance, play clock (15 s pick timer).

## Screen list
1. Splash / title
2. Main menu
3. Guest start / save team (username + PIN)
4. Team builder (name, logo builder: shapes, colors, mascots; uniform; field)
5. Mode select (Quick vs CPU, Link Play, Season, Ranked)
6. CPU difficulty select (Rookie, Pro, All-Pro, Legend)
7. Playbook builder (offense / defense, formations, variants)
8. Coach level / unlock ladder
9. Locker / cosmetics (uniforms, field, logos), coins (earned)
10. Pre-game (weather, wind, fair/leveled mode)
11. On-field game view + scoreboard
12. Pick phase (offense play + protection; defense call) with 15 s timer
13. Pick reveal (cards flip, tier banner)
14. Play animation / result card
15. Tendency stats panel
16. 4th-down decision (punt / FG / go)
17. 2-pt / PAT decision
18. Kick meter (FG/PAT/punt/kickoff) + defense block tap
19. TD replay
20. Overtime / game over / post-game rewards (XP, coins, level up)
21. Season hub (schedule, standings, playoffs)
22. Link play lobby (invite link, friend code, turn timer)
23. Ranked leaderboard (monthly)
24. Preset taunts picker
25. Account / transfer code / recovery code / settings (sound, mute taunts)
26. Onboarding coach-guide overlay
27. Privacy / kid-safety info page
