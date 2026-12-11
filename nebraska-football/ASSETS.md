# ASSETS.md: sprites, fonts, audio, and free sources

Nothing was bought. Only sources whose license was checked are listed as free.

## Sprite list
**Players (16×24 px, palette-swappable for team colors)**
- Offense: QB, RB, FB, WR (×3), TE, OL (×5)
- Defense: DL (×4), LB (×3), CB (×2), S (×2)
- Special teams: K, P, holder, returner
- Officials: referee (signals)

**Field tiles (16×16 px):** grass light/dark stripe, yard line, hash marks, yard numbers 10-50 (mirrored), end zone (tintable), sideline, snow overlay, rain overlay.

**UI:** buttons (normal/pressed), panels, play cards (offense gold, defense blue), tier banners (BIG WIN / WIN / NEUTRAL / LOSS / DISASTER), pick timer bar, wind arrow, kick meter (power bar, accuracy sweet spot, block window), scoreboard strip, coin, XP bar, lock icon, tendency bars.

**Team builder parts:** shapes (shield, circle, diamond, +more), mascots (bulldog, hawk, bear, rocket, shark, tiger, eagle, lion, pirate, viking; fictional), helmet and jersey previews.

## Animation frames per action
See ART-STYLE.md "Animation frame list". Summary: idle 2, run 4, sprint 4, throw 3, catch 2, block 3, tackle 3, fall 3, kick 4, celebrate 4, card flip 6.

## Fonts (open license verified)
| Font | License | Source |
|---|---|---|
| Press Start 2P | SIL Open Font License (OFL) | https://github.com/google/fonts/tree/main/ofl/pressstart2p |
| Silkscreen | SIL Open Font License (OFL) | https://github.com/google/fonts/tree/main/ofl/silkscreen |

## Free art sources (license verified)
| Source | License | Notes |
|---|---|---|
| Kenney 2D Sports Pack | CC0 (Kenney states all game assets on its asset pages are public domain/CC0; attribution not required) | Top-down sports sprites; may need recoloring to the 16-bit look. https://kenney.nl/assets/sports-pack , license FAQ https://kenney.nl/support |

Other sources were not checked; verify license before use. Prefer original pixel art to match the concept images.

## Audio (in `audio/`)
Generated with ElevenLabs (announcer voice "David - Sports Arena Announcer"; SFX and music models listed in audio/AUDIO-CREDITS.md). Check ElevenLabs plan terms for commercial use before launch.

| File | Type | Length (s) |
|---|---|---|
| `audio/announcer/big.mp3` | announcer | 2.19 |
| `audio/announcer/big2.mp3` | announcer | 2.38 |
| `audio/announcer/call.mp3` | announcer | 1.31 |
| `audio/announcer/end.mp3` | announcer | 1.83 |
| `audio/announcer/fg_good.mp3` | announcer | 2.17 |
| `audio/announcer/fg_nogood.mp3` | announcer | 2.17 |
| `audio/announcer/fum.mp3` | announcer | 1.96 |
| `audio/announcer/fum_rec.mp3` | announcer | 1.83 |
| `audio/announcer/int.mp3` | announcer | 1.83 |
| `audio/announcer/ot.mp3` | announcer | 1.62 |
| `audio/announcer/ot2.mp3` | announcer | 2.14 |
| `audio/announcer/sack.mp3` | announcer | 2.35 |
| `audio/announcer/safety.mp3` | announcer | 2.48 |
| `audio/announcer/td1.mp3` | announcer | 0.94 |
| `audio/announcer/td2.mp3` | announcer | 1.96 |
| `audio/sfx/coin.mp3` | sfx | 1.04 |
| `audio/sfx/crowd_groan.mp3` | sfx | 2.04 |
| `audio/sfx/crowd_roar.mp3` | sfx | 3.03 |
| `audio/sfx/hit.mp3` | sfx | 1.04 |
| `audio/sfx/kick.mp3` | sfx | 0.52 |
| `audio/sfx/level_up.mp3` | sfx | 2.04 |
| `audio/sfx/menu_click.mp3` | sfx | 0.52 |
| `audio/sfx/meter_tick.mp3` | sfx | 0.52 |
| `audio/sfx/reveal_sting.mp3` | sfx | 1.52 |
| `audio/sfx/snap.mp3` | sfx | 1.04 |
| `audio/sfx/td_fanfare.mp3` | sfx | 4.05 |
| `audio/sfx/whistle.mp3` | sfx | 2.04 |
| `audio/music/menu_theme.mp3` | music | 60.02 |

Crowd groan and snap are quieter than the others (mean about -34 and -32 dB); normalize before shipping. Nobody has listened to these clips yet, so review them by ear.
