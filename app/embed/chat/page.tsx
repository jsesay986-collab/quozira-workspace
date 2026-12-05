import ChatWidget from "@/app/components/chat/ChatWidget";

export const instant = false;

export default function EmbedChatPage() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return null;
  }

  return <ChatWidget supabaseUrl={supabaseUrl} supabaseKey={supabaseKey} />;
}
