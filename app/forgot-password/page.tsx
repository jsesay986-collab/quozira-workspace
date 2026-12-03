"use client";

import { useActionState } from "react";
import { ArrowLeft, Mail } from "lucide-react";
import { requestPasswordReset } from "@/app/actions/auth";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState(requestPasswordReset, null);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#07131f] px-5">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
        <h1 className="text-xl font-bold text-[#102a43]">Reset password</h1>
        <p className="mt-2 text-sm leading-6 text-[#627d98]">
          Enter your authorised employee email to receive a secure reset link.
        </p>
        <form action={action} className="mt-6 space-y-5">
          <div className="relative">
            <Mail className="absolute left-3 top-3 text-[#829ab1]" size={18} />
            <input
              name="email"
              type="email"
              required
              className="h-11 w-full rounded-lg border border-[#d9e2ec] pl-10 pr-3 text-sm text-[#102a43]"
              placeholder="name@company.com"
            />
          </div>
          {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
          {state?.success && <p className="text-sm text-[#087f71]">{state.success}</p>}
          <button
            disabled={pending}
            className="h-11 w-full rounded-lg bg-[#087f71] text-sm font-bold text-white"
          >
            {pending ? "Sending..." : "Send reset link"}
          </button>
          <a href="/login" className="flex items-center justify-center gap-2 text-sm font-semibold text-[#486581]">
            <ArrowLeft size={16} /> Back to sign in
          </a>
        </form>
      </section>
    </main>
  );
}
