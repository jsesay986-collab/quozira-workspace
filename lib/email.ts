import "server-only";

type EmailResult = { ok: true } | { ok: false; error: string };

export function isWorkspaceEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL);
}

async function sendWorkspaceEmail(to: string, subject: string, text: string): Promise<EmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) {
    return {
      ok: false,
      error: "Email sending is not configured. Add RESEND_API_KEY and RESEND_FROM_EMAIL on the server.",
    };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to, subject, text }),
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `The email provider rejected the message (HTTP ${response.status}).`,
      };
    }

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "The email provider could not be reached.",
    };
  }
}

export async function sendWorkspaceEmailBatch(
  recipients: string[],
  subject: string,
  text: string,
) {
  if (!isWorkspaceEmailConfigured()) {
    return {
      sent: 0,
      failed: recipients.length,
      error: "Email sending is not configured. Add RESEND_API_KEY and RESEND_FROM_EMAIL on the server.",
    };
  }

  let sent = 0;
  let failed = 0;
  let firstError: string | undefined;

  for (let start = 0; start < recipients.length; start += 5) {
    const results = await Promise.all(
      recipients.slice(start, start + 5).map((recipient) =>
        sendWorkspaceEmail(recipient, subject, text),
      ),
    );

    for (const result of results) {
      if (result.ok) {
        sent += 1;
      } else {
        failed += 1;
        firstError ??= result.error;
      }
    }
  }

  return { sent, failed, error: firstError };
}
