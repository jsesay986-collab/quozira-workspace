import type { LucideIcon } from "lucide-react";

export function FeaturePage({
  title,
  description,
  icon: Icon,
  status = "This module is not configured yet.",
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  status?: string;
}) {
  return (
    <div>
      <div className="mb-6 flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e8f7f4] text-[#087f71]">
          <Icon size={21} />
        </div>
        <div>
          <p className="text-sm font-semibold text-[#087f71]">QUOZIRA WORKSPACE</p>
          <h1 className="mt-1 text-2xl font-bold text-[#102a43]">{title}</h1>
          <p className="mt-1 text-sm text-[#627d98]">{description}</p>
        </div>
      </div>
      <section className="rounded-xl border border-[#e1e8ef] bg-white p-6 shadow-sm">
        <div className="flex min-h-40 flex-col items-center justify-center rounded-lg border border-dashed border-[#d9e2ec] bg-[#fafcfd] px-5 text-center">
          <Icon className="text-[#829ab1]" size={24} />
          <p className="mt-3 max-w-lg text-sm text-[#627d98]">{status}</p>
          <p className="mt-1 text-xs text-[#829ab1]">
            No data is shown until it is available from the workspace database.
          </p>
        </div>
      </section>
    </div>
  );
}
