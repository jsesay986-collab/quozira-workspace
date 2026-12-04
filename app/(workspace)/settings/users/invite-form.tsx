"use client";

import { useActionState } from "react";
import { UserRoundPlus } from "lucide-react";
import { inviteEmployee } from "@/app/actions/users";

export function InviteEmployeeForm({ enabled }: { enabled: boolean }) {
  const [state, formAction, pending] = useActionState(inviteEmployee, null);

  return (
    <section className="rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
      <h2 className="font-bold text-[#102a43]">Invite a worker</h2>
      <p className="mt-1 text-sm text-[#627d98]">
        They’ll receive an email invitation to set their password and join the workspace.
      </p>

      {!enabled ? (
        <p role="status" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Invitations need the server-only <code>SUPABASE_SERVICE_ROLE_KEY</code> configured in Vercel. Add it under
          Project Settings → Environment Variables, then redeploy. Never add it as a <code>NEXT_PUBLIC_</code> variable.
        </p>
      ) : (
        <form action={formAction} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-[#334e68]">
            Full name
            <input
              name="fullName"
              required
              minLength={2}
              maxLength={100}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal outline-none focus:border-[#087f71]"
              placeholder="Employee name"
            />
          </label>
          <label className="text-sm font-semibold text-[#334e68]">
            Work email
            <input
              name="email"
              type="email"
              required
              className="mt-1.5 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal outline-none focus:border-[#087f71]"
              placeholder="employee@company.com"
            />
          </label>
          <label className="text-sm font-semibold text-[#334e68]">
            Job title <span className="font-normal text-[#829ab1]">(optional)</span>
            <input
              name="jobTitle"
              maxLength={100}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal outline-none focus:border-[#087f71]"
              placeholder="Customer support"
            />
          </label>
          <label className="text-sm font-semibold text-[#334e68]">
            Workspace role
            <select
              name="role"
              defaultValue="employee"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#d9e2ec] bg-white px-3 font-normal outline-none focus:border-[#087f71]"
            >
              <option value="employee">Worker / Employee</option>
              <option value="supervisor">Supervisor</option>
              <option value="manager">Manager</option>
              <option value="administrator">Administrator</option>
            </select>
          </label>

          {state?.error && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 sm:col-span-2">
              {state.error}
            </p>
          )}
          {state?.success && (
            <p role="status" className="rounded-lg bg-[#e8f7f4] p-3 text-sm text-[#087f71] sm:col-span-2">
              {state.success}
            </p>
          )}
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#087f71] px-4 text-sm font-semibold text-white hover:bg-[#06695f] disabled:cursor-wait disabled:opacity-60"
            >
              <UserRoundPlus size={17} />
              {pending ? "Sending invitation..." : "Send invitation"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
