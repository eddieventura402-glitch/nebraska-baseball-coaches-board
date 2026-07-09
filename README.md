# Nebraska Baseball Coaches Board

A Nebraska youth and travel baseball board for coaches and directors to:

- find opponents
- post tryouts
- fill tournaments
- search approved teams and coaches

## Current state

The UI is built and polished, and the project now uses Supabase for:

- email/password sign-in
- coach profile submission and approval state
- live feed reads/writes
- approved-only directory access
- admin review actions

The app is close, but there are still a few launch tasks left before public deployment.

## Stack

- Vite
- React
- Tailwind CSS v4
- Supabase
- Netlify

## Local development

```bash
npm install
npm run dev
```

## Deployment foundation

- Environment template: `.env.example`
- Netlify config: `netlify.toml`
- Database schema: `supabase/schema.sql`
- Setup notes: `DEPLOYMENT.md`
- Initial admin account: `eddie.ventura402@gmail.com`

## Major launch tasks still required

1. Re-run the latest `supabase/schema.sql` so the new view, RPC, and security trigger exist in your database
2. Set the correct Supabase Auth redirect URLs for local and production
3. Confirm `eddie.ventura402@gmail.com` can sign in and open `/admin`
4. Finish profile editing
5. Finalize legal/contact details and production testing
