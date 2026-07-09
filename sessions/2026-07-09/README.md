# Session — 2026-07-09

## Full build spec, as provided by Eddie

### Purpose
A platform for Nebraska youth/travel baseball coaches to connect for scheduling games, scrimmages, tournaments, and tryouts — replacing scattered Facebook group posts. Solves two core problems: (1) finding a coach or team to play, and (2) reconnecting with a coach you already have a game scheduled with but lost contact info for.

### Tech Stack
- Frontend: Vite + React
- Backend/DB: Supabase (free tier — 500MB storage/DB limit)
- Hosting: Netlify (free tier)
- Maps/Geocoding: Google Maps Geocoding API (for field address autopopulate — free tier, watch usage caps)

Cost note: to stay within Supabase's free tier, avoid image uploads (no team logos/photos stored in the DB — team identity is handled via the profile color feature instead).

### User Roles
1. Coach — creates a profile, posts to games/tryouts/tournament feeds
2. Org Director — separate profile type, can also post tryouts
3. Admin (Eddie) — approves/denies new signups, can ban users

### Coach/Director Profile Fields
- Name
- Team name (free text, autocomplete/auto-suggest against existing team names to prevent duplicates)
- Age group (needs confirmation — suggest starting with 8U-14U or full USSSA range 6U-18U)
- Division/skill level (Rec, A, AA/Double A, AAA/Triple A, Major — confirm exact tiers)
- Region (not yet defined — e.g. Omaha Metro, Lincoln/Southeast, Central, Panhandle/West, Northeast — placeholder)
- City (free text/dropdown covering Nebraska cities)
- Contact info: phone, email
- Contact preference: call/text/email — default combination, overridable per post
- Profile color (color picker, visual identifier on posts)
- Role: coach or director
- Status: pending/approved/banned

Profiles editable by the coach after approval (no re-approval needed for edits).

### Approval Workflow
New signups submit profile info + a verification item (e.g. team's Facebook page link). Goes into a pending queue. Admin (Eddie) approves or denies. Only approved profiles can post or appear in search.

### Admin Capabilities
Review/approve/deny pending signups. Ban users who misuse the platform.

### Feeds

**1. Games/Scrimmage Feed**
Post type: "looking for a game" or "have a game, need info". Fields: age group, division, region, city, field name + address (auto-populated via Google Maps geocoding), date/time, expiration date (auto-expires on event date). Manual delete option. Mark as filled instead of delete (stays visible as resolved).

**2. Tryouts Feed**
Postable by both coaches and org directors. Fields: age group, date/time, location. No approval needed beyond standard account approval.

**3. Tournament Feed**
Post: "hosting a tournament, need X teams," age group, contact method (overridable per-post). No approval needed to post. Custom expiration date set by poster. Manual delete/mark as filled.

### Search & Filters
Search by team name or coach name (same autocomplete data as signup). Filter across all feeds by: age group, division, region, city.

### Explicitly Excluded
- No rating/review system for coaches
- No preloaded team or organization list — fully user-generated with autocomplete
- No preloaded field list — fully user-generated with Google Maps autopopulate

### Onboarding
Simple "How It Works" page for new users. Reminder messaging: delete or mark posts as filled once resolved.

### Open Items for Eddie to Confirm
1. Finalize the Nebraska region list
2. Finalize age group brackets
3. Finalize division/skill-level tiers
4. Confirm director signup/verification process

### Suggested Database Tables (Supabase)

**profiles**
`id, name, email, phone, contact_pref (array: call/text/email), team_name, age_group, division, region, city, profile_color, role (coach/director/admin), status (pending/approved/banned), verification_link, created_at`

**posts**
`id, user_id, type (game/tryout/tournament), age_group, division, region, city, field_name, field_address, field_lat, field_lng, event_date, expiration_date, teams_needed (tournament only), contact_override, status (active/filled/expired), created_at`
