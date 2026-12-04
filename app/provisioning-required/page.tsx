import { ShieldAlert } from "lucide-react";
import { logout } from "@/app/actions/auth";

export const instant = false;

export default async function ProvisioningRequiredPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;
  const awaitingApproval = reason === "approval";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#07131f] px-5">
      <section className="max-w-md rounded-2xl bg-white p-8 text-center">
        <ShieldAlert className="mx-auto text-[#087f71]" size={40} />
        <h1 className="mt-4 text-xl font-bold text-[#102a43]">
          {awaitingApproval ? "Waiting for administrator approval" : "Workspace setup is incomplete"}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#627d98]">
          {awaitingApproval
            ? "Your invitation was accepted. An administrator must activate your workspace access before you can continue."
            : "Your account is not assigned to a workspace yet. Contact the QUOZIRA WORKSPACE administrator."}
        </p>
        <form action={logout} className="mt-5">
          <button className="text-sm font-semibold text-[#087f71] hover:underline">Sign out</button>
        </form>
      </section>
    </main>
  );
}
