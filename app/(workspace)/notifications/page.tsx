import { Bell } from "lucide-react";
import { FeaturePage } from "@/app/(workspace)/_components/feature-page";
import { requireUser } from "@/lib/auth";

export const instant = false;

export default async function NotificationsPage() {
  await requireUser();
  return (
    <FeaturePage
      title="Notifications"
      description="Updates and activity relevant to your account."
      icon={Bell}
      status="No notifications are available yet."
    />
  );
}
