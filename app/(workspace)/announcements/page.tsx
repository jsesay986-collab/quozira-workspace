import { Megaphone } from "lucide-react";
import { FeaturePage } from "@/app/(workspace)/_components/feature-page";
import { requireUser } from "@/lib/auth";

export const instant = false;

export default async function AnnouncementsPage() {
  await requireUser();
  return (
    <FeaturePage
      title="Announcements"
      description="Company and department updates for workspace members."
      icon={Megaphone}
      status="No announcements have been published yet."
    />
  );
}
