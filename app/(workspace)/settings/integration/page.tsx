import { Cable, CheckCircle2, CircleAlert } from "lucide-react";
import { requireRole } from "@/lib/auth";

export const instant = false;

export default async function IntegrationSettingsPage() {
  await requireRole(["administrator"]);
  const propertyId = process.env.NEXT_PUBLIC_TAWK_PROPERTY_ID ?? "";
  const widgetId = process.env.NEXT_PUBLIC_TAWK_WIDGET_ID ?? "";
  const hasValidIds =
    /^[a-f\d]{24}$/i.test(propertyId) &&
    /^[a-z\d_-]{1,64}$/i.test(widgetId);
  const hasSiteApiKey = Boolean(process.env.TAWK_SITE_API_KEY);
  const isConnected = hasValidIds && hasSiteApiKey;

  return (
    <div>
      <div className="mb-6 flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e8f7f4] text-[#087f71]">
          <Cable size={21} />
        </div>
        <div>
          <p className="text-sm font-semibold text-[#087f71]">QUOZIRA WORKSPACE</p>
          <h1 className="mt-1 text-2xl font-bold text-[#102a43]">Tawk.to Integration</h1>
          <p className="mt-1 text-sm text-[#627d98]">
            Connect the support widget and securely associate conversations with signed-in workspace users.
          </p>
        </div>
      </div>

      <section className="max-w-3xl rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2">
          {isConnected ? (
            <CheckCircle2 className="text-[#087f71]" size={20} />
          ) : (
            <CircleAlert className="text-amber-600" size={20} />
          )}
          <h2 className="font-bold text-[#102a43]">
            {isConnected ? "Tawk.to connection configured" : "Tawk.to setup is incomplete"}
          </h2>
        </div>
        <p className="mt-3 text-sm leading-6 text-[#627d98]">
          {hasValidIds
            ? "The property and widget identifiers are configured."
            : "Set valid property and widget IDs from your Tawk.to widget embed code."}
          {" "}
          {hasSiteApiKey
            ? "Secure visitor identity signing is configured on the server."
            : "A private Tawk.to Site API Key is still needed for secure account identity."}
        </p>

        <div className="mt-5 rounded-lg border border-[#edf1f5] bg-[#f8fafb] p-4">
          <p className="font-semibold text-[#334e68]">Add these variables in Vercel → Project → Settings → Environment Variables, then redeploy:</p>
          <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-[#486581]">
            <li><code>NEXT_PUBLIC_TAWK_PROPERTY_ID</code> — public property ID.</li>
            <li><code>NEXT_PUBLIC_TAWK_WIDGET_ID</code> — public widget ID from the embed code.</li>
            <li><code>TAWK_SITE_API_KEY</code> — private key, server-only; never use a <code>NEXT_PUBLIC_</code> name.</li>
          </ul>
        </div>

        <p className="mt-4 text-sm leading-6 text-[#627d98]">
          The embedded widget is a visitor chat linked to the signed-in workspace user. To work as support agents,
          employees also need their own agent invitations in Tawk.to; the workspace cannot create Tawk.to agent accounts.
        </p>
      </section>
    </div>
  );
}
