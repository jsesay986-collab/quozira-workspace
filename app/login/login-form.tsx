"use client";

import { useActionState } from "react";
import { Building2, LockKeyhole, Mail } from "lucide-react";
import { login } from "@/app/actions/auth";

export function LoginForm({ authMessage }: { authMessage?: string }) {
  const [state, action, pending] = useActionState(login, null);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#07131f] px-5 py-10">
      <section className="w-full max-w-md rounded-2xl border border-white/10 bg-white p-8 shadow-2xl shadow-black/30">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#087f71] text-white">
            <Building2 size={22} />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#087f71]">
              Secure access
            </p>
            <h1 className="text-xl font-bold text-[#102a43]">QUOZIRA WORKSPACE</h1>
          </div>
        </div>

        <form action={action} className="space-y-5">
          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-semibold text-[#243b53]">
              Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 text-[#829ab1]" size={18} />
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                className="h-11 w-full rounded-lg border border-[#d9e2ec] pl-10 pr-3 text-sm text-[#102a43] outline-none transition focus:border-[#087f71] focus:ring-2 focus:ring-[#087f71]/15"
                placeholder="name@company.com"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-semibold text-[#243b53]">
              Password
            </label>
            <div className="relative">
              <LockKeyhole className="absolute left-3 top-3 text-[#829ab1]" size={18} />
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                minLength={8}
                className="h-11 w-full rounded-lg border border-[#d9e2ec] pl-10 pr-3 text-sm text-[#102a43] outline-none transition focus:border-[#087f71] focus:ring-2 focus:ring-[#087f71]/15"
              />
            </div>
          </div>

          {state?.error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {state.error}
            </p>
          )}
          {authMessage && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {authMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="h-11 w-full rounded-lg bg-[#087f71] text-sm font-bold text-white transition hover:bg-[#06695f] disabled:cursor-wait disabled:opacity-70"
          >
            {pending ? "Signing in..." : "Sign in"}
          </button>

          <div className="text-center">
            <a href="/forgot-password" className="text-sm font-semibold text-[#087f71] hover:underline">
              Forgot password?
            </a>
          </div>
        </form>
      </section>
    </main>
  );
}
