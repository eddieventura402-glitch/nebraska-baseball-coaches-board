# Audio starter pack: credits

Generated with the ElevenLabs connector on December 9, 2026.

| Item | Count | Model | Credits reported per generation | Subtotal |
|---|---|---|---|---|
| Announcer lines (15 lines in one take, split into 15 files in `announcer/`) | 1 generation | eleven_v4, voice "David - Sports Arena Announcer" | 568 | 568 |
| Sound effects (`sfx/`) | 12 | eleven_text_to_sound_v3 | 17 each | 204 |
| Menu theme, 60 s (`music/menu_theme.mp3`) | 1 | eleven_music_v2_5 | 900 | 900 |
| **Total** | | | | **1,672** |

The account usage page could not be read (the ElevenLabs connection needs an extra permission), so these are the per-generation costs reported by the tool, not an account statement. An unused estimate-only SFX node was created but not run.

## Announcer lines
td1 "Touchdown!", td2 "He's in! Touchdown!", sack "Sacked! Brought down behind the line!", int "Picked off! Interception!", fum "Fumble! The ball is loose!", fum_rec "They recover it! Turnover!", big "Big gain! He breaks free!", big2 "He's gone! Nobody's catching him!", fg_good "The kick is up... and it's good!", fg_nogood "The kick is up... no good!", safety "Safety! Two points for the defense!", ot "We're going to overtime!", ot2 "Sudden death! Next score wins!", end "And that's the ball game!", call "What a call!"

Splitting was done at quiet points between lines using word timestamps from an automatic transcript. The auto-transcript heard `big.mp3` as "Big game!"; listen to confirm. The unsplit take is kept in `raw/announcer_all.mp3`.

## Sound effects
hit, whistle, crowd_roar, crowd_groan, snap, kick, meter_tick, reveal_sting, menu_click, coin, level_up, td_fanfare.

Licensing: check ElevenLabs plan terms for commercial use of generated audio (including library voices) before launch.
