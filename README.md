# GAME NIGHT — family party games (TV + phones)

One screen (TV or laptop) is the board; everyone's phone is the controller. No app, no sign-up. Static site, deploys to Netlify as is.

## Games in the lobby
| Game | id | Players | Phone does |
|---|---|---|---|
| Brain Blitz (trivia) | trivia | up to 8 | tap answers (Easy = pictures) |
| Star Swarm (space shooter) | swarm | up to 8, FFA or Red vs Blue | slide to steer, BOOST |
| Doodle Dash (draw & guess) | doodle | 2-8, FFA or teams | draw / type guesses |
| Sky Hop (tap to fly) | hop | up to 8 | tap to hop |
| Paddle Brawl (paddle battle) | rally | 1v1 / 2v2, others rotate in | drag paddle |
| Putt Party (mini golf) | golf | up to 8 at once | pull back to putt |
| Puck Rush (air hockey) | hockey | 1v1 / 2v2, others rotate in | drag striker |

Parked (files kept, not in the hub): Texas Hold'em, Blackjack, Forehead Frenzy, Sled Dash — see `parked/README.md`.

## Room features
- **Single game** or **Game Night** (3/5/7 games, place points 10-8-6-5-4-3-2-1 every game, champion + awards at the end).
- **Next game: Host picks / Players vote.** In vote mode everyone taps a game on their phone (lobby and end-of-game screens); the lobby follows the most votes (ties keep the current game). The host's tap counts as their vote; a tap on the TV itself overrides.
- **Who can join: Anyone with code / Private · PIN.** Private rooms ask new players for a 4-digit PIN that only the host sees (TV lobby + host phone). Players who were already in reconnect without it.
- **How to play** card on the TV and every phone before a game's first round in the room: pitch, 3 steps, what your phone does. Starts when everyone taps GOT IT, after 14 s, or when the host skips.
- Works with a TV/laptop host or **No TV** (host plays on a phone and shares the link).

## Deploy (Netlify)
Drag this folder (or the zip) onto Netlify's deploy page. No build step: `netlify.toml` publishes the folder as is and sets cache headers; `_redirects` serves `/join/CODE`.
Networking: PeerJS over WebRTC (host's browser runs the game). Signaling uses the free public PeerJS broker. Some strict networks (school/guest Wi-Fi, some cellular) may need a TURN relay added to `iceServers` in `js/net.js`.

## Run locally
    node server.mjs            # http://localhost:8787
- TV host: `/host.html` (`?new=1` = fresh room) · phone host: `/host.html?mode=phone` · players: `/join/CODE`

## Tests (tools/, need `npm install` there once; uses Chrome)
    node engine-smoke.mjs | b4-smoke.mjs | word-smoke.mjs     # engine / game rules, no browser
    node gamecheck.mjs <game> <outdir>                       # TV + 4 phones play one game end to end, screenshots
    node vis.mjs <outdir> · vis2.mjs <outdir> · tvlobby.mjs   # screen shots: lobby, votes, PIN, how-to, TV spacing
    node speed.mjs                                           # first-load size + time on slow 4G
    PERF=1 node gamecheck.mjs swarm /tmp/x                   # frame times (phone at 4x slower CPU)
The box's Chrome blocks WebRTC, so tests swap PeerJS for a local relay (`tools/fakepeer.mjs`).

## Code map
- `js/engine.js` room, players, teams, votes, PIN, how-to, trivia, Game Night scoring (host only, no DOM)
- `js/net.js` PeerJS host/client · `js/host.js` host page · `js/phone.js` phone app · `js/tv.js` TV app
- `js/flow.js` shared bits: flow picker, room options, vote strip, How to play content + card, final screens
- `js/games/plugins.js` registry of on-demand games (code + CSS load only when the game starts)
- Games: `games/swarm.js` + `swarmplay.js` · `games/doodle.js` + `wordtv.js` + `wordphone.js` + `wordart.js` · `games/golf*.js`, `games/hockey*.js`, `games/b4draw.js`, `games/extra.js` · `games/rally.js`, `games/hop.js`, `games/draw.js`, `tvplay.js`, `phoneplay.js`
- `css/polish.css` premium feel layer (springy buttons, per-game colors, transitions, vote/PIN/how-to styles) · `js/polish.js` haptics + press feedback
- Fonts: Latin-subset WOFF2 (`assets/fonts/*-latin.woff2`, TTF kept as fallback)

## Public rooms + live counters (Netlify Function)

The home page shows **games played today**, **rooms open**, and a **Public rooms** list. That needs the small
function in `netlify/functions/board.mjs`, which stores room check-ins in Netlify Blobs (free, built into Netlify).

- A room appears in the public list **only** if its host picks **Public list** under "Who can join".
  "Code only" and "PIN" rooms are never listed (they only add to the "rooms open" count).
- Stored: room code, host's first name, player count, current game, PIN yes/no, a timestamp. Rooms vanish
  from the list 50 seconds after their last check-in and are deleted after 10 minutes.
- If the function isn't deployed (drag-and-drop deploy, or opening files locally), the counters and list just
  stay hidden. Everything else works.

### Deploying with the function

Drag-and-drop deploys skip functions. Use one of these instead:

**Netlify CLI (from this folder):**
```
npm install                 # gets @netlify/blobs
npx netlify-cli login
npx netlify-cli link        # pick the game-night-fun site
npx netlify-cli deploy --build --prod
```

**Or GitHub:** put this folder in a GitHub repo and connect it to the site in Netlify
(Site configuration → Build & deploy → Link repository). Netlify installs and deploys on every push.

Local testing: `node server.mjs` runs the same board logic in memory at `/api/board`.

## Solo play

Home page → **Play solo** (`/host.html?mode=phone&solo=1`): no room, no network. Games that need friends
(Doodle Dash, Rope Rumble, Paddle Brawl, Puck Rush) are greyed out with a "2+" tag.
