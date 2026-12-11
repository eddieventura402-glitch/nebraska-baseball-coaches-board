# LEGAL-CHECKLIST.md

Not legal advice. Have a lawyer review before launch.

## COPPA basics (children under 13)
- The FTC amended the COPPA Rule; published April 22, 2025, effective June 23, 2025, with compliance required by **April 22, 2026** ([Federal Register](https://www.federalregister.gov/documents/full_text/html/2025/04/22/2025-05904.html), [reginfo](https://www.reginfo.gov/public/do/eAgendaViewRule?RIN=3084-AB58&pubId=202504)).
- A game aimed at all ages including school kids is likely "directed to children" or mixed-audience; assume COPPA applies.
- Personal information includes persistent identifiers (cookies, IP address, device IDs) ([16 CFR 312.2](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-c/part-312)).
- Persistent identifiers used solely for "support for internal operations" (e.g. keeping the game working, authentication) are exempt from parental consent, but the privacy notice must say so in general terms ([FTC COPPA FAQ](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions)).
- Amended rule adds: written information security program, written data retention policy published in the privacy notice, separate parental consent for third-party disclosure ([Finnegan summary](https://www.finnegan.com/en/insights/articles/coppas-amended-rule-is-now-in-full-effect-what-operators-need-to-know.html)).
- Our design choices that help: guest play, generated usernames, PIN instead of password/email, no free chat, preset taunts, no third-party ads/trackers, no uploads.

## Checklist
- [ ] Privacy policy drafted and reviewed (PRIVACY-COPPA.md)
- [ ] Written data retention and deletion policy with timeframes
- [ ] Written information security program
- [ ] Vendor review: Supabase, Netlify, ElevenLabs terms (data processing, children's data)
- [ ] Optional parent email: decide whether collecting it triggers parental consent duties
- [ ] Terms of service
- [ ] School use: check any school/district requirements
- [ ] **Trademark:** Eddie picked **Coach Clash**. A real clearance search (USPTO plus common-law uses) by a trademark attorney is still needed before buying a domain or filing. See the quick screen below.
- [ ] **Domain:** suggested playcoachclash.com or coachclash.app. As of 8:28 PM CT, December 9, 2026, both returned "not found" on RDAP (not registered). coachclash.com is registered by someone else and doesn't load a site. Nothing has been registered.

## Name screen: "Coach Clash" (quick screen, NOT legal advice)
Checked December 9, 2026 (Central Time) with web search and a third-party trademark search site. I could not query the USPTO's own search (tmsearch.uspto.gov) directly because it needs a browser.

| What | Finding | Source |
|---|---|---|
| Game in production with the same name | **Aftermath interactive** lists **"Coach Clash"** as a "Fantasy sports 3.0" title, "Turns drafting into a high-intensity PVP battle," marked "In production / Under development." Same name, and also a competitive sports game. **This is the main concern.** | https://aftermathplay.com/ |
| EA marketing character | EA / Golf Clash used **"Coach Clash"** as a character name in an October 2025 marketing film ("Coach Clash is here to school your swing"). It's a promo character, not a game title, but EA has used the phrase. | https://www.linkedin.com/posts/beckpua_this-one-was-fun-welcome-to-the-world-coach-activity-7387160560452411392-z0e_ |
| Esports tournament series | "Coach Clash" was a StarCraft II community tournament series (2019-2021). Low concern. | https://liquipedia.net/starcraft2/Coach_Clash |
| Similar EU mark | **"Clash of the Coaches"**: EU trademark (EUTM 019408977), registered, owner James Rowe (Spain); sports-event promotion/organization classes. Similar wording, different order. | https://www.trademarkelite.com/europe/trademark/trademark-detail/019408977/Clash-of-the-Coaches |
| Similar Spanish fantasy platform | "Clash of Coaches" (clashofcoaches.com), a Spanish-language fantasy football platform. | https://clashofcoaches.com/ |
| US trademark database (third-party) | Trademarkia's exact-phrase search for "coach clash" returned **0 results**. This is not the USPTO database itself, so treat it as indicative only. | https://www.trademarkia.com/search?q=%22coach%20clash%22 |

**Screen takeaway:** I found no US trademark registration for "Coach Clash" in the third-party search. But a game studio (Aftermath interactive) is already building a competitive sports game called **Coach Clash**, and EA used the phrase in Golf Clash marketing. That raises a real risk of confusion or a later claim. Recommend a professional USPTO clearance search before buying a domain or launching publicly.
- [ ] Avoid real NFL/college team names, logos, uniforms, player names

## Asset licensing
| Asset | License / status |
|---|---|
| Press Start 2P, Silkscreen fonts | SIL OFL (verified in google/fonts metadata) |
| Kenney 2D Sports Pack | CC0 (Kenney support page) |
| obscenity library | MIT |
| LDNOOBW word list | CC-BY-4.0 (attribution required) |
| ElevenLabs audio (announcer, SFX, music) | Depends on ElevenLabs plan terms; verify commercial-use rights and library-voice terms |
| Concept images | AI-generated concepts for reference; not final assets |
| Phaser | MIT |
