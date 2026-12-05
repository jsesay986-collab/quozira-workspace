import Link from "next/link";
import { MessageCircleMore } from "lucide-react";
import { FeaturePage } from "@/app/(workspace)/_components/feature-page";
import { requireRole } from "@/lib/auth";

export const instant = false;

export default async function ConversationsPage() {
  await requireRole(["administrator", "manager", "supervisor"]);
  return (
    <>
      <FeaturePage
        title="Conversations"
        description="Customer conversation activity from the Quozira website chat."
        icon={MessageCircleMore}
        status="Website conversations are handled in the live Chat Inbox."
      />
      <Link
        href="/chat-inbox"
        className="mt-4 inline-flex h-10 items-center rounded-lg bg-[#1e3a5f] px-4 text-sm font-semibold text-white hover:bg-[#152b47]"
      >
        Open Chat Inbox
      </Link>
    </>
  );
}
