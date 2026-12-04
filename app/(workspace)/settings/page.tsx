import { Settings } from "lucide-react";
import { requireRole } from "@/lib/auth";

export const instant = false;

export default async function SettingsPage() {
  const { supabase, profile } = await requireRole(["administrator", "manager"]);
  const { data: organization, error } = await supabase
    .from("organizations")
    .select("name, slug, created_at")
    .eq("id", profile.organization_id)
    .maybeSingle();

  return (
    <div>
      <p className="text-sm font-semibold text-[#087f71]">Workspace</p>
      <h1 className="mt-1 text-2xl font-bold text-[#102a43]">Settings</h1>
      <section className="mt-6 max-w-2xl rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <Settings className="text-[#087f71]" size={19} />
          <h2 className="font-bold text-[#102a43]">Organisation</h2>
        </div>
        {error ? (
          <p role="alert" className="mt-4 text-sm text-red-700">Settings could not be loaded: {error.message}</p>
        ) : organization ? (
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[#829ab1]">Name</dt>
              <dd className="mt-1 font-semibold text-[#102a43]">{organization.name}</dd>
            </div>
            <div>
              <dt className="text-[#829ab1]">Organisation ID</dt>
              <dd className="mt-1 font-mono text-xs text-[#486581]">{organization.slug}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-4 text-sm text-[#627d98]">No organisation settings were found.</p>
        )}
      </section>
    </div>
  );
}
