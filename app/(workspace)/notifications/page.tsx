import { Bell } from "lucide-react";
import { FeaturePage } from "@/app/(workspace)/_components/feature-page";
import { requireRole } from "@/lib/auth";

export const instant = false;

export default async function NotificationsPage() {
  await requireRole(["administrator", "manager", "supervisor"]);
  return (
    <FeaturePage
      title="Notifications"
      description="Updates and activity relevant to your account."
      icon={Bell}
      status="No notifications are available yet."
    />
  );
}
