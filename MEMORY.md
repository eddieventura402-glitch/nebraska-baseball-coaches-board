# MEMORY — Nebraska Baseball Coaches Board

## 2026-07-09 · Project kickoff
**What was decided:** Build a platform for Nebraska youth/travel baseball coaches to post and find games, scrimmages, tryouts, and tournaments — replacing scattered Facebook group posts. Full spec provided by Eddie (see below). Stack: Vite + React, Supabase (free tier), Netlify hosting, Google Maps Geocoding API for field addresses.
**Why:** Facebook groups scatter this info and make it hard to (1) find an opponent/team and (2) reconnect with a coach you already scheduled a game with but lost contact info for.
**What was rejected:** No preloaded team/org/field lists — fully user-generated with autocomplete to prevent duplicates, to keep the platform lightweight and avoid maintaining reference data.

## Full build spec (source of truth)
See the spec Eddie provided 2026-07-09 — reproduced in `sessions/2026-07-09/README.md`. Covers: user roles (coach/director/admin), profile fields, approval workflow, three feeds (games/tryouts/tournaments), search/filters, onboarding, and the Supabase table design (`profiles`, `posts`).

## 2026-07-09 · Build sequencing + open items resolved
**What was decided:**
- Build order: **design-first mockups**. Use ui-ux-pro-max to build clickable UI for all core screens (signup, admin approval queue, three feeds, search) with fake data before any Supabase wiring. Eddie approves the look before backend work starts.
- Age groups: **8U-14U**.
- Division/skill tiers: **5-tier — Rec, A, AA, AAA, Major**.
- Nebraska regions: **5 regions — Omaha Metro, Lincoln/Southeast, Central, Panhandle/West, Northeast**.
**Why:** Eddie chose design-first so the look is locked before backend effort goes in. Recommended options chosen for age brackets/divisions/regions to match existing travel-ball terminology and balance granularity against Nebraska's small population.
**What was rejected:**
- Backend-first skeleton and vertical-slice build order (design-first chosen instead)
- Full USSSA 6U-18U age range (narrower 8U-14U chosen)
- 3-tier division system (5-tier chosen for precision)
- 3-region split (5-region chosen to avoid lumping Omaha and Lincoln together)

## Still open
- **Director signup/verification process** — spec didn't get a direct answer yet. Defaulting to "same verification as coach" (profile info + a link, e.g. org's Facebook/website) unless Eddie says otherwise — will flag this default in the build summary.

## 2026-07-09 · Design-first mockup pass built and verified
**What was decided:** Built the full Vite + React app with mock/local-state data (no Supabase yet) at the project root. Design system generated via ui-ux-pro-max: "Vibrant & Block-based" style, purple/green sporty palette (`design-system/nebraska-baseball-coaches-board/MASTER.md`), Barlow Condensed/Barlow fonts. All 7 screens built: Home, Sign Up, Admin queue (pending/approved/banned tabs), Games/Tryouts/Tournament feeds with new-post modals, cross-feed search+filter, How It Works. Verified in-browser via the preview toolset — every flow (signup, approve/deny/ban, create/mark-filled/delete on all 3 feeds, search, filters) exercised and confirmed working.
**Why:** Eddie chose design-first sequencing so the look locks in before Supabase wiring starts.
**Bugs found and fixed during verification:**
- `approveProfile`/`banProfile` called a second `setState` from inside a `setState` updater function — React StrictMode double-invokes updaters in dev, which silently double-counted every approve/ban. Fixed by reading current state from closure and calling both setters directly (no nesting).
- The mock "current logged-in profile" always resolved to an existing approved profile, so the Sign Up **form** was unreachable once any account existed — nav always showed "My Profile" instead of "Sign Up." Split into two routes: `/signup` (always shows the create-profile form) and `/profile` (shows "who the feeds treat as you," only reachable once a profile exists).
**What's next:** Eddie reviews the look/flows in the browser; once approved, next pass wires up Supabase (schema, auth-lite via approval-gated access, real geocoding) per the vertical-slice or backend-first approach as needed.

## 2026-07-09 · Visual direction reset toward Revi-style glass UI
**What was decided:** Move the Nebraska board away from the heavier sporty/blocky mockup style and toward a sleeker Revi-inspired interface: pale mint and ice-tinted backgrounds, frosted glass panels, softer borders, lighter typography, and more restrained CTA treatments. Keep the app structure and coach-first workflow intact while re-skinning the surfaces and hierarchy.
**Why:** Eddie felt the original Claude-built version looked bland and the first redesign still read too heavy. The Revi app's cleaner, more premium feel was the target reference for a website people will actually use.
**What was rejected:** Keeping the bold sports-board aesthetic, saturated accent buttons, and hard opaque panels from the prior design pass.

## 2026-07-09 · Visual direction reset toward sports-network UI
**What was decided:** Shift the interface away from the softer Revi-like glass look into a modern sports-network style: dark navy global header, red call-to-action accents, condensed uppercase display type, stronger card hierarchy, and scoreboard-like search/feed surfaces.
**Why:** Eddie wanted the product to feel more like an ESPN or sports app instead of a premium wellness or SaaS interface. The sports context needed to be obvious at first glance.
**What was rejected:** Keeping the mint/ice palette and frosted-glass-heavy presentation as the main design language.

## 2026-07-09 · Initial production admin account
**What was decided:** Use `eddie.ventura402@gmail.com` as the first real admin account for production setup.
**Why:** This gives the Supabase auth and approval workflow a concrete owner for admin access and pending-signup review.
**What was rejected:** Leaving the first admin undefined during backend wiring.

## 2026-07-09 · Fall Ball becomes the only contact-enabled section
**What was decided:** Add a dedicated Fall Ball feed for coaches to post open fall ball roster spots, and make it the only section where direct contact information is exposed to approved members. Directory search remains available, but it no longer reveals contact actions.
**Why:** Eddie wanted a narrower, more intentional place for coach-to-coach outreach instead of exposing contact access across the broader board.
**What was rejected:** Keeping contact visibility in the directory or in other feeds like games, tryouts, or tournaments.

## 2026-07-09 · Supabase live-data pass
**What was decided:** Replace the mock/local React state layer with real Supabase-backed auth and data. The app now uses magic-link sign-in, real `profiles` and `posts` reads/writes, approved-only posting, approved-only directory access, and a backend-driven admin review flow. Public board browsing stays open, while direct contact remains limited to approved Fall Ball posts.
**Why:** The project needed to move from polished prototype to deployable product without losing the browsing and trust rules already established in the UI.
**What was rejected:** Keeping the in-memory mock context, exposing full profile rows to the public board, or leaving self-approval/self-promotion open in the database policy layer.

## 2026-07-09 · Initial admin bootstrap hardening
**What was decided:** The latest `supabase/schema.sql` now bootstraps `eddie.ventura402@gmail.com` as the first approved admin during profile creation, adds a public-safe `board_profiles` view for feed cards/directory, and routes admin review through `review_profile(...)`.
**Why:** The app needed a workable first-admin path plus a safer public-data contract before deployment.
**What was rejected:** Manual ongoing admin role edits as the normal path, or using the full `profiles` table directly for anonymous/public card rendering.
