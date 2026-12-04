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
   - Production site URL: `https://quozira-workspace-82vb.vercel.app`
   - Local development site URL: `http://localhost:3000`
   - Auth confirmation path: `/auth/confirm?next=/update-password`
4. Set the production site URL under **Authentication** -> **URL Configuration** -> **Site URL**.
5. Add `http://localhost:3000/**` to **Redirect URLs** for local testing.
6. Add `https://quozira-workspace-82vb.vercel.app/**` to **Redirect URLs** for production.
7. Under **Authentication -> Email Templates**, update the **Invite user** template link to:

   ```text
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/update-password
   ```

8. Update the **Confirm signup** template link to:

   ```text
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup&next=/update-password
   ```

9. Update the **Reset password** template link to:

   ```text
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/update-password
   ```

   These links send the one-time token to the app’s server confirmation route, which verifies it and creates the secure session cookie.

The migration creates the Phase 1 organisation, profile, department, team, employee, invitation, and audit foundations with Row Level Security. New auth users are initially inactive and do not belong to an organisation. Provision them only through a private server or SQL process.

## Enable administrator invitations

The application sends invitations through Supabase Auth Admin from a server action. Configure the secret on the hosting server only:

1. In Supabase, open **Project Settings → API Keys** and copy the server-side `service_role` secret key. Do not use the publishable key.
2. In Vercel, open the workspace project **Settings → Environment Variables**.
3. Add `SUPABASE_SERVICE_ROLE_KEY` with that secret value for the Production environment (and Preview if needed).
4. Add `NEXT_PUBLIC_SITE_URL` with `https://quozira-workspace-82vb.vercel.app` for Production so invitation and password links use the stable deployed domain.
5. Save the settings and redeploy the project.
6. In QUOZIRA WORKSPACE, open **Settings → User Management**. Enter the worker’s name, work email, optional job title, and role, then select **Send invitation**.
7. After the worker confirms the email and chooses a password, review their email confirmation and last sign-in in **Workspace accounts**, then select **Activate access**. They cannot open protected workspace pages until you activate them.

Never add this key to a `NEXT_PUBLIC_` variable, browser code, source control, or chat. The server action verifies the signed-in profile has the administrator role before using it.

## Employee schedules and Tawk.to access

1. Apply `supabase/migrations/202612040001_employee_onboarding_schedule.sql` using Supabase **SQL Editor**.
2. In QUOZIRA WORKSPACE, open **My Schedule** and use **Add a shift** to assign an employee a shift. Shift start/end values are converted from the manager's local browser time to UTC in the database; dates display in each viewer's local timezone.
3. Invite each worker separately as an agent in Tawk.to. Workspace access does not automatically grant Tawk.to access.
4. Employees can select **Tawk.to** from the workspace or their dashboard to open `https://dashboard.tawk.to` in a new tab. They sign in using the agent account you created in Tawk.to.
