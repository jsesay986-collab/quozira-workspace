import { Activity } from "lucide-react";
import { FeaturePage } from "@/app/(workspace)/_components/feature-page";
import { requireRole } from "@/lib/auth";

export const instant = false;

export default async function PerformancePage() {
  await requireRole(["administrator", "manager", "supervisor"]);
  return (
    <FeaturePage
      title="Performance"
      description="Verified employee and department performance measures."
      icon={Activity}
      status="Performance reports will appear when verified conversation and quality-review data is available."
    />
  );
}
