import { Cable } from "lucide-react";
import { FeaturePage } from "@/app/(workspace)/_components/feature-page";
import { requireRole } from "@/lib/auth";

export const instant = false;

export default async function IntegrationSettingsPage() {
  await requireRole(["administrator"]);
  return (
    <FeaturePage
      title="Tawk.to Integration"
      description="Connection status and supported Tawk.to integration settings."
      icon={Cable}
      status="Integration credentials and webhook processing are not configured. No Tawk.to data is being reported."
    />
  );
}
