import { ClipboardList } from "lucide-react";
import { FeaturePage } from "@/app/(workspace)/_components/feature-page";
import { requireRole } from "@/lib/auth";

export const instant = false;

export default async function ReportsPage() {
  await requireRole(["administrator", "manager"]);
  return (
    <FeaturePage
      title="Reports"
      description="Employee, attendance, conversation, performance, and quality reports."
      icon={ClipboardList}
      status="No report exports are available yet. Reports will use verified workspace records only."
    />
  );
}
