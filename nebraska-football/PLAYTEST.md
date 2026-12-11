# PLAYTEST.md: balance and device checklist

## 1. Balance: target outcome rates vs sourced stats
Sourced targets (NFL): net yards per pass play 6.0 (2023); yards per carry 4.20 / 4.44 / 4.36 (2023/24/25); sack rate 7.1 / 6.9 / 6.9%; INT 2.3 / 2.2 / 2.2%; 4th-down conversion 56.8% (2024); 2-pt 41% (2024). Sources are listed in `data/outcome-distributions.json`.

Current design-estimate distributions (200k simulated plays per tier; neutral calibrated):

| Kind | Tier | Mean yds | Sack | INT | Fumble | 15+ yds |
|---|---|---|---|---|---|---|
| pass | BW | 11.97 | 0.03 | 0.01 | 0.005 | 0.431 |
| pass | W | 8.73 | 0.05 | 0.014 | 0.006 | 0.298 |
| pass | N | 5.98 | 0.07 | 0.02 | 0.007 | 0.182 |
| pass | L | 3.25 | 0.101 | 0.029 | 0.009 | 0.084 |
| pass | D | 0.89 | 0.15 | 0.043 | 0.012 | 0.018 |
| run | BW | 7.99 | 0.0 | 0.0 | 0.006 | 0.096 |
| run | W | 6.0 | 0.0 | 0.0 | 0.007 | 0.03 |
| run | N | 4.3 | 0.0 | 0.0 | 0.008 | 0.005 |
| run | L | 2.51 | 0.0 | 0.0 | 0.01 | 0.0 |
| run | D | 0.79 | 0.0 | 0.0 | 0.014 | 0.0 |

Checks:
- [ ] Neutral pass mean within ±0.5 yd of 6.0
- [ ] Neutral run mean within ±0.5 yd of 4.3
- [ ] Sack rate 6-8% on neutral matchups
- [ ] INT rate about 2% on neutral pass plays
- [ ] Turnovers feel rare (turnovers per drive < ~0.3; DESIGN ESTIMATE)
- [ ] No single play is dominant: best play's win rate vs best-response defense < 55% (DESIGN ESTIMATE)
- [ ] Repeat-play penalty stops spam: repeating one play 3+ times lowers its average
- [ ] Blocking side vs blitz side matters but doesn't decide games
- [ ] CPU Legend beats Rookie ~65-75% (DESIGN ESTIMATE)
- [ ] Kicking: FG% by band near 97.1 / 94.3 / 76.7 / 69.9; PAT near 95.8 (2024 NFL)
- [ ] Quick game (one drive each) lasts about 3 minutes
- [ ] Fair mode: equal ratings give ~50/50 between equal-skill players

## 2. School WiFi and Chromebook
- [ ] Loads on a school network that blocks some CDNs; all assets served from Netlify origin
- [ ] No third-party requests (check DevTools Network: only own domain + Supabase)
- [ ] Works on a low-end Chromebook: ≥ 30 fps, load < 3 MB
- [ ] Audio starts only after a tap (autoplay rules)
- [ ] Offline: vs-CPU works after first load (service worker)

## 3. Mobile 390 / 430 px
- [ ] iPhone-size 390×844 and 430×932 portrait: no clipping, no horizontal scroll
- [ ] Landscape play supported
- [ ] Touch targets ≥ 44 px (pick cards, protection buttons, kick meter tap area)
- [ ] 15 s pick timer readable
- [ ] Safe areas (notch) respected
- [ ] Add to home screen works (PWA manifest, icons)
