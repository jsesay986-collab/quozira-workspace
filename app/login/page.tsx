import { LoginForm } from "@/app/login/login-form";

export const instant = false;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const authMessage =
    error === "invite-link"
      ? "That invitation link is invalid or expired. Ask an administrator to send a new one."
      : undefined;

  return <LoginForm authMessage={authMessage} />;
}
