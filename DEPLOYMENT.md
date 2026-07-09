# Deployment Readiness

The app is now wired to real Supabase auth and database reads/writes.

## Required services

1. Supabase project
2. Netlify site
3. Optional Google Maps Geocoding API key

## Environment variables

Copy `.env.example` to `.env.local` for local development and set the same values in Netlify for production.

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_APP_NAME`
- `VITE_ADMIN_EMAILS`

For the first production admin account, use:

- `eddie.ventura402@gmail.com`

## Supabase setup

1. Create a new Supabase project.
2. Run the SQL in `supabase/schema.sql`.
3. In Supabase Auth, set your site URL and redirect URL to your local/dev URL and your production Netlify URL.
4. Run the latest SQL in `supabase/schema.sql` again even if you already ran an older version. This version adds:
   - the `board_profiles` public-safe view
   - the `review_profile(...)` admin function
   - the trigger that locks down self-approval/self-promotion
   - auto-bootstrap for `eddie.ventura402@gmail.com` as the first admin
5. Sign in with `eddie.ventura402@gmail.com`, submit the coach profile once, and the trigger will mark it as approved admin.

### Emergency admin bootstrap

If the local setup UI is acting up during the first admin pass, you can create the admin profile directly in SQL after the auth user exists:

```sql
insert into public.profiles (
  id,
  email,
  name,
  team_name,
  age_group,
  division,
  region,
  city,
  phone,
  contact_pref,
  profile_color,
  role,
  status,
  verification_link
)
select
  id,
  email,
  'Eddie Ventura',
  'Nebraska Baseball Coaches Board',
  'Admin',
  'Admin',
  'Admin',
  'Omaha',
  '402-000-0000',
  array['email']::public.contact_method[],
  '#1E3A8A',
  'admin'::public.app_role,
  'approved'::public.profile_status,
  'https://gdnxlemjwuchsihauyup.supabase.co'
from auth.users
where email = 'eddie.ventura402@gmail.com'
on conflict (id) do update
set
  email = excluded.email,
  name = excluded.name,
  team_name = excluded.team_name,
  age_group = excluded.age_group,
  division = excluded.division,
  region = excluded.region,
  city = excluded.city,
  phone = excluded.phone,
  contact_pref = excluded.contact_pref,
  profile_color = excluded.profile_color,
  role = excluded.role,
  status = excluded.status,
  verification_link = excluded.verification_link;
```

## Netlify setup

1. Connect the repo to Netlify.
2. Build command: `npm run build`
3. Publish directory: `dist`
4. Add the environment variables above.
5. In Supabase Auth URL settings, add the production Netlify URL as an allowed redirect.

## Current status

This repo now includes:

- SPA deploy config for Netlify
- real Supabase session handling with email/password auth
- real profile submission flow
- real feed reads/writes
- admin queue wired to backend review actions
- Supabase schema with public-safe profile view and admin review RPC

Still required before public launch:

- Real profile editing
- Optional seeded starter content so the board is not empty on day one
- Final legal/business contact details
- Final browser QA on production URLs

## Deploy checklist

1. In Supabase, rerun the latest `supabase/schema.sql` until it completes cleanly.
2. In Supabase Auth:
   - make sure Email auth is enabled
   - set `Site URL` to your Netlify production URL once you have it
   - add both your local URL and Netlify URL to allowed redirects
3. In Netlify, set:
   - build command: `npm run build`
   - publish directory: `dist`
4. In Netlify environment variables, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_APP_NAME`
   - `VITE_ADMIN_EMAILS=eddie.ventura402@gmail.com`
5. Sign in on production with `eddie.ventura402@gmail.com` and confirm:
   - the header no longer shows `Sign In` / `Sign Up`
   - `/admin` opens
   - pending approvals appear there when profiles exist
