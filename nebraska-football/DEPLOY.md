# DEPLOY.md: Netlify hosting + Supabase backend (LOCKED stack)

Rule: **Nothing goes live without Eddie's OK.** Use draft/preview deploys for review.

## 1. Netlify: static PWA hosting
1. Build: `npm run build` → output `dist/`.
2. `netlify.toml`:
```toml
[build]
  command = "npm run build"
  publish = "dist"

[[headers]]
  for = "/*"
  [headers.values]
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "no-referrer"
    Permissions-Policy = "camera=(), microphone=(), geolocation=()"
    Content-Security-Policy = "default-src 'self'; connect-src 'self' https://*.supabase.co wss://*.supabase.co; img-src 'self' data:; media-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'"

[[headers]]
  for = "/sw.js"
  [headers.values]
    Cache-Control = "no-cache"
```
(Adjust CSP if Phaser needs `blob:` workers; test.)
3. SPA fallback: `/* /index.html 200`.
4. Draft deploy (preview URL, not production): `netlify deploy --dir=dist` (no `--prod`). Production: `netlify deploy --dir=dist --prod` **only after Eddie approves**.
5. Free tier: 300 credits/month; production deploys cost 15 credits each (https://www.netlify.com/pricing/). Prefer draft deploys for reviews.

## 2. Supabase project setup
1. Create a project (free tier; note free projects pause after 1 week of inactivity: https://supabase.com/pricing).
2. **Auth:** enable Anonymous sign-ins for guests. Optional Google/Apple providers for adults only. Disable email sign-up for kids' flow.
3. **Tables:** create via migrations in `supabase/migrations/` per TECH-SPEC.md section 3.
4. **RLS:** enable on every table. Examples:
```sql
alter table profiles enable row level security;
create policy "own profile read" on profiles for select using (auth.uid() = id);
create policy "own profile update" on profiles for update using (auth.uid() = id);

alter table picks_pending enable row level security;
-- no client select policy for opponents; only owner reads own pending pick
create policy "own pending pick" on picks_pending for select using (auth.uid() = player_id);
```
5. **Edge functions:** `supabase functions new resolve-play` etc. Resolution logic imports the shared pure engine from M2. Use the service role key only inside edge functions (server), never in the client.
6. **Scheduled jobs:** `pg_cron` for async turn timeouts (24 h forfeit).

## 3. Environment variable names (no values)
Client (Vite, exposed): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_GAME_ENV` (draft|prod).
Server (edge functions only): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PICK_SIGNING_SECRET`.
Never commit values. Store in Netlify/Supabase dashboards.

## 4. Draft → ship flow
1. PR → Netlify deploy preview (automatic) → run PLAYTEST.md checks on preview.
2. Draft deploy link sent to Eddie for review.
3. Eddie approves → production deploy.
4. Database migrations applied to production only after approval.

## 5. Name and domain
The game is **Coach Clash** (`GAME_NAME` in `src/config/game.ts`). Suggested domain: playcoachclash.com or coachclash.app. As of 8:28 PM CT, December 9, 2026, both returned "not found" on RDAP (not registered). coachclash.com is registered by someone else. Don't buy or connect a custom domain without Eddie's OK.
