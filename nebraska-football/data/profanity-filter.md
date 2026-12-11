# Profanity / word filter: starter approach

Used for: team names, generated usernames.

1. **Library:** [`obscenity`](https://github.com/jo3-l/obscenity) (npm `obscenity`, MIT license, v0.4.6 checked Dec 9, 2026). Handles leetspeak and common evasions.
2. **Extra list:** [LDNOOBW list](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words) (CC-BY-4.0, attribution required). Add kid-specific and bullying terms manually.
3. **Normalize first:** lowercase, strip spaces/punctuation, map 4→a, 3→e, 0→o, 1→i, 5→s, 7→t, @→a, $→s; collapse repeats.
4. **Server-side check:** validate in an edge function (client check is only for instant feedback).
5. **Generated usernames:** generate from `username-wordlists.json`, then run the filter on the full string and on concatenated boundaries (e.g. adjective+noun joins).
6. **Allowlist** for false positives (e.g. "Scunthorpe problem").
7. Review the lists yourself: open lists contain offensive words and some false positives.
