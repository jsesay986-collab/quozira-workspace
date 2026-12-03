import { ShieldAlert } from "lucide-react";

export default function ProvisioningRequiredPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#07131f] px-5">
      <section className="max-w-md rounded-2xl bg-white p-8 text-center">
        <ShieldAlert className="mx-auto text-[#087f71]" size={40} />
        <h1 className="mt-4 text-xl font-bold text-[#102a43]">Workspace access pending</h1>
        <p className="mt-3 text-sm leading-6 text-[#627d98]">
          Your account has not been provisioned to an organisation or has been suspended.
          Contact an authorised workspace administrator.
        </p>
      </section>
    </main>
  );
}
