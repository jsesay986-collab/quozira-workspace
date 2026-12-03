# Supabase setup

## Apply the Phase 1 migration

1. Open the Supabase dashboard for project `iixawlizklcmmrwbnvbi`.
2. Open **SQL Editor**.
3. Open `supabase/migrations/202612030001_phase1_foundation.sql`.
4. Paste the complete SQL into a new query.
5. Run it once.
6. Confirm the migration succeeded by checking **Table Editor** for `organizations`, `profiles`, `departments`, `teams`, `employees`, `invitations`, and `audit_logs`.

## Disable public registration

1. Open **Authentication** -> **Providers** -> **Email**.
2. Disable **Allow new users to sign up**.
3. Confirm email delivery settings and the site URL:
   - Local development site URL: `http://localhost:3000`
   - Password callback path: `/auth/callback?next=/update-password`
4. Add the same site URL under **Authentication** -> **URL Configuration** -> **Site URL**.
5. Add `http://localhost:3000/**` to **Redirect URLs** for local testing.

The migration creates the Phase 1 organisation, profile, department, team, employee, invitation, and audit foundations with Row Level Security. New auth users are initially inactive and do not belong to an organisation. Provision them only through a private server or SQL process.
