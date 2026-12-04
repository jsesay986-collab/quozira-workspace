"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function UpdatePasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function updatePassword(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      setMessage(`Unable to update password: ${error.message}`);
      return;
    }

    setMessage("Password set. Your workspace is opening...");
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#07131f] px-5">
      <form onSubmit={updatePassword} className="w-full max-w-md rounded-2xl bg-white p-8">
        <h1 className="text-xl font-bold text-[#102a43]">Create new password</h1>
        <input
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-6 h-11 w-full rounded-lg border border-[#d9e2ec] px-3"
          placeholder="New password"
        />
        {message && <p className="mt-4 text-sm text-[#087f71]">{message}</p>}
        <button disabled={loading} className="mt-5 h-11 w-full rounded-lg bg-[#087f71] font-bold text-white">
          {loading ? "Updating..." : "Update password"}
        </button>
      </form>
    </main>
  );
}
