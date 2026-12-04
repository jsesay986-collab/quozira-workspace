"use client";

import { useActionState, useRef } from "react";
import { CalendarPlus } from "lucide-react";
import { createEmployeeSchedule } from "@/app/actions/schedule";

type EmployeeOption = {
  profileId: string;
  name: string;
  email: string;
};

export function ShiftForm({ employees }: { employees: EmployeeOption[] }) {
  const [state, formAction, pending] = useActionState(createEmployeeSchedule, null);
  const startsAtRef = useRef<HTMLInputElement>(null);
  const endsAtRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function prepareTimes(event: React.FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const data = new FormData(form);
    const startLocal = String(data.get("startLocal") ?? "");
    const endLocal = String(data.get("endLocal") ?? "");
    if (!startLocal || !endLocal || !startsAtRef.current || !endsAtRef.current) return;

    const start = new Date(startLocal);
    const end = new Date(endLocal);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return;

    startsAtRef.current.value = start.toISOString();
    endsAtRef.current.value = end.toISOString();
  }

  return (
    <details className="mb-5 rounded-xl border border-[#e1e8ef] bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 font-semibold text-[#087f71]">
        <CalendarPlus size={18} />
        Add a shift
      </summary>
      <form ref={formRef} action={formAction} onSubmit={prepareTimes} className="grid gap-4 border-t border-[#edf1f5] p-5 sm:grid-cols-2">
        <input ref={startsAtRef} type="hidden" name="startsAt" />
        <input ref={endsAtRef} type="hidden" name="endsAt" />
        <label className="text-sm font-semibold text-[#334e68]">
          Employee
          <select
            name="employeeProfileId"
            required
            defaultValue=""
            className="mt-1.5 h-10 w-full rounded-lg border border-[#d9e2ec] bg-white px-3 font-normal"
          >
            <option value="" disabled>Select employee</option>
            {employees.map((employee) => (
              <option key={employee.profileId} value={employee.profileId}>
                {employee.name} — {employee.email}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold text-[#334e68]">
          Shift title
          <input
            name="title"
            required
            minLength={2}
            maxLength={100}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal"
            placeholder="Morning support"
          />
        </label>
        <label className="text-sm font-semibold text-[#334e68]">
          Starts
          <input
            name="startLocal"
            type="datetime-local"
            required
            className="mt-1.5 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal"
          />
        </label>
        <label className="text-sm font-semibold text-[#334e68]">
          Ends
          <input
            name="endLocal"
            type="datetime-local"
            required
            className="mt-1.5 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal"
          />
        </label>
        <label className="text-sm font-semibold text-[#334e68] sm:col-span-2">
          Notes <span className="font-normal text-[#829ab1]">(optional)</span>
          <textarea
            name="notes"
            maxLength={500}
            rows={2}
            className="mt-1.5 w-full rounded-lg border border-[#d9e2ec] px-3 py-2 font-normal"
            placeholder="Location or shift details"
          />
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
        <button
          disabled={pending || employees.length === 0}
          className="h-10 w-fit rounded-lg bg-[#087f71] px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Saving shift..." : "Save shift"}
        </button>
        {employees.length === 0 && (
          <p className="text-sm text-[#627d98]">Invite an employee before assigning a shift.</p>
        )}
      </form>
    </details>
  );
}
