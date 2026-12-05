import { z } from "zod";
import { ChatInbox } from "@/app/(workspace)/chat-inbox/chat-inbox";
import { requireUser } from "@/lib/auth";

export const instant = false;

export default async function ChatInboxPage({
  searchParams,
}: {
  searchParams: Promise<{ conversation?: string }>;
}) {
  const { user, profile } = await requireUser();
  const params = await searchParams;
  const parsedId = z.uuid().safeParse(params.conversation);

  return (
    <ChatInbox
      userId={user.id}
      fallbackDisplayName={profile.full_name?.trim() || "Quozira Agent"}
      initialConversationId={parsedId.success ? parsedId.data : null}
    />
  );
}
