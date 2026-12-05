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

## Employee schedules

1. Apply `supabase/migrations/202612040001_employee_onboarding_schedule.sql` using Supabase **SQL Editor**.
2. In QUOZIRA WORKSPACE, open **My Schedule** and use **Add a shift** to assign an employee a shift. Shift start/end values are converted from the manager's local browser time to UTC in the database; dates display in each viewer's local timezone.

## Projects and employee communication

1. Apply `supabase/migrations/202612040002_workspace_projects_messaging.sql` using Supabase **SQL Editor**.
2. Administrators and managers can create projects from **Projects** and assign them to active employees. Employees see only projects assigned to their own account.
3. Active workspace members can use **Messages** for private messages. Employees can message administrators, managers, and supervisors; managers can message employees.
4. Administrators, managers, and supervisors can post **Announcements**, which are visible to all active workspace members.
5. To send email copies from Messages or Announcements, configure a Resend account with a verified sending domain, then add these server-only variables in Vercel:
   - `RESEND_API_KEY`: the private Resend API key.
   - `RESEND_FROM_EMAIL`: a sender address on the verified domain, such as `Quozira Workspace <notifications@your-domain.com>`.
6. Redeploy after adding the variables. If they are not set, in-app messages and announcements still work, while email delivery reports that setup is missing.

Never use `NEXT_PUBLIC_` for email or Supabase server secrets.

## Live updates, replies, and schedule editing

1. After applying the projects and messaging migration above, apply `supabase/migrations/202612040003_live_collaboration_and_schedule_management.sql`.
2. The latest app build uses Supabase Realtime to refresh project assignments, announcements, schedules, and incoming messages. If Realtime is unavailable, the workspace refreshes on focus and every 30 seconds.
3. The header bell shows unread message counts. Open **Messages** to read, mark messages as read, and reply in the existing conversation.
4. Administrators and managers can edit project assignments/status or remove a project. They can navigate the monthly schedule, select a day, edit shift hours, or remove a shift.
5. Apply the migrations in order: Phase 1, employee schedules, projects and messaging, then live collaboration and schedule management. The matching application build must also be deployed.

## Project managers, reports, announcements, and presence

1. After migrations `202612040001`, `202612040002`, and `202612040003` have been applied, run `supabase/migrations/202612040004_workspace_management_reporting_presence.sql` in the Supabase SQL Editor.
2. This migration adds the project-manager assignment, manager-scoped messaging and reply checks, private reports and replies, announcement notifications, administrator-managed department/team policies, and QUOZIRA presence.
3. Assign an active manager or supervisor to every existing project from **Projects → Edit project**. New projects require a project manager.
4. Employees can message only a manager of a project assigned to them and submit reports to that project's manager. Managers and supervisors can message or report to administrators; employees cannot directly message administrators. Administrators can message workspace members.
5. Employees and managers can reply to reports visible to them. Administrators can see all reports. Report threads remain private to their reporter, recipient, and administrators.
6. Administrators can create, edit, and delete departments and teams and assign employee department/team/supervisor relationships. Managers can view the structure but cannot change it.
7. Administrators and managers can edit or delete announcements and schedules/projects within the organisation. New announcements create individual in-app notifications for other active workspace members.
8. **Online** on Performance means a recent authenticated QUOZIRA check-in (within 90 seconds). It does not show customer-chat availability; agents manage that separately in the Inbox. Performance workload totals use project records; they are not quality or productivity scores.

Apply each migration only once and in order. If a previous migration failed partway through, stop and inspect the SQL Editor error before retrying; do not rerun earlier foundation migrations against a live database.

## Phase 1: canonical roles

Before changing roles, make a database backup from **Quozira Workspace** using **Project Settings → Database → Backups** if that option is available. Also export the `profiles` and `invitations` tables as CSV from **Table Editor** and keep the files somewhere private.

After migrations `202612030001` through `202612040004` have been applied, run `supabase/migrations/202612050001_canonical_workspace_roles.sql` in the **Quozira Workspace** SQL Editor. It adds `workspace_role` and `is_supervisor` fields alongside the existing role fields and maps old role values to the new names. It does not delete or overwrite the legacy `role` column or its existing values.

To mark the CEO account as the single owner, copy that account's user ID from **Quozira Workspace → Authentication → Users**, then run this in the same SQL Editor after replacing the placeholder with that UUID:

```sql
do $$
declare
  owner_user_id uuid := 'REPLACE_WITH_OWNER_USER_UUID';
begin
  update public.profiles
  set workspace_role = 'owner'
  where id = owner_user_id
    and role::text = 'administrator'
    and organization_id is not null
    and is_active = true;

  if not found then
    raise exception 'No active administrator profile matched that user ID.';
  end if;
end
$$;
```

The migration trigger maps the legacy `role` value into `workspace_role` when a profile or invitation is created or its legacy role changes. It never writes to the legacy `role` column. For the owner account to keep access to existing administrator-only pages, promote an active profile whose legacy role is already `administrator`. Do not select an ID from Quozira Chat; this must be the Quozira Workspace Auth user ID.

The staff invitation form now offers **Admin**, **Manager**, and **Agent**. Existing supervisors are represented as `workspace_role = 'manager'` with `is_supervisor = true`. Owner and client accounts are not offered in staff invitations; clients must be linked to a customer during the client-portal phase.

The file `supabase/chat_inbox_setup.sql` is for the separate **Quozira Chat** project, not Quozira Workspace. It adds chat-side presence and lead tables and additive lead fields. Do not run that file against Quozira Workspace.

## Workspace live-chat integration

The chat-specific server client uses `CHAT_SUPABASE_URL` first, then `SUPABASE_URL`, then `NEXT_PUBLIC_SUPABASE_URL`. It uses `CHAT_SUPABASE_SERVICE_ROLE_KEY` first, then `SUPABASE_SERVICE_ROLE_KEY`. The service-role key must be copied from **Project Settings → API Keys** for the database that holds the chat tables and stored only in the Workspace Vercel project's server environment.

The current Inbox browser client and its Realtime subscriptions still use `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Therefore, for the current client-side Inbox to work, `CHAT_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_URL` must point to the same Supabase project. Do not point the server chat client at a different project without first moving chat reads, writes, and Realtime behind an authenticated server API.

For a fresh chat schema, apply `202612050002_website_chat_tables.sql.sql`, then `202612050003_chat_routing_and_leads.sql.sql`, then `chat_agent_presence_setup.sql`, then `chat_handoff_setup.sql`. Workspace user IDs are stored as UUID values and intentionally have no foreign keys to the chat project's `auth.users`; the server actions check Workspace roles before modifying the roster.

For an existing chat database, do not rerun the fresh-schema migrations over live tables. Review the additive statements in `chat_agent_presence_setup.sql` and `chat_handoff_setup.sql` and run them manually in that chat project's **SQL Editor**. They do not delete data. `chat_handoff_setup.sql` adds the missing handoff reason column if needed, refreshes the active-agent availability function, gives the server role explicit chat-table access, and creates the transaction-safe queue function used by `POST /api/chat/handoff`.

The website's server-side integration request must use `POST` to the Workspace URL `/api/chat/handoff`, send `Authorization: Bearer <WEBSITE_SHARED_SECRET>` and `Content-Type: application/json`, and provide `conversationId` (a UUID) and `reason` (1–180 characters). The website should set an approximately eight-second request timeout; that client-side timeout must be implemented in the website project.
