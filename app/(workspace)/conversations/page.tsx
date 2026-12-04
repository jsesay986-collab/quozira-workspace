import { MessageCircleMore } from "lucide-react";
import { FeaturePage } from "@/app/(workspace)/_components/feature-page";
import { requireRole } from "@/lib/auth";

export const instant = false;

export default async function ConversationsPage() {
  await requireRole(["administrator", "manager", "supervisor"]);
  return (
    <FeaturePage
      title="Conversations"
      description="Customer conversation activity from connected support channels."
      icon={MessageCircleMore}
      status="No conversation records are available. Connect and configure Tawk.to before conversation data can appear."
    />
  );
}
