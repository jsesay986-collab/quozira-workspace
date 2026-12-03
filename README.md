# QUOZIRA WORKSPACE

Secure internal business and customer-service workspace built with Next.js and Supabase.

## Phase 1

The current implementation provides:

- Supabase email/password authentication
- Protected App Router routes
- Password recovery and confirmation callbacks
- Role-aware workspace navigation
- A live active-employee dashboard count
- Organisation and employee database foundations
- Row Level Security policies
- Phase 1 Supabase migration

## Development

```powershell
npm install
copy .env.example .env.local
npm run dev
```

Apply `supabase/migrations/202612030001_phase1_foundation.sql` in Supabase before testing the application.
