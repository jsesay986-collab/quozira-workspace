import { redirect } from "next/navigation";
import { z } from "zod";

export const instant = false;

export default async function ChatConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;
  const parsedId = z.uuid().safeParse(conversationId);
  if (!parsedId.success) redirect("/chat-inbox");
  redirect(`/chat-inbox?conversation=${parsedId.data}`);
}
