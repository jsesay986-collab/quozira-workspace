# QUOZIRA WORKSPACE

Secure internal business and customer-service workspace built with Next.js and Supabase.

## Current foundation

The current implementation provides:

- Supabase email/password authentication
- Protected App Router routes
- Password recovery and confirmation callbacks
- Role-aware workspace navigation
- Database-backed active-employee dashboard count
- Employee directory and administrator-only user invitations
- Organisation, profile, employee, and invitation foundations
- Row Level Security policies
- Phase 1 Supabase migration
- Working routes for all sidebar links, with clear empty states where a module is not yet configured

## Development

```powershell
npm install
copy .env.example .env.local
npm run dev
```

Apply `supabase/migrations/202612030001_phase1_foundation.sql` in Supabase before testing the application.

Employee invitations require `SUPABASE_SERVICE_ROLE_KEY` to be set only as a server environment variable (for example, in Vercel Project Settings → Environment Variables). Never prefix it with `NEXT_PUBLIC_` or commit its value. Public employee registration remains disabled; administrators invite users from **Settings → User Management**.
