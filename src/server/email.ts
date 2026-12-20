/**
 * One small email helper. It uses Resend when RESEND_API_KEY is set and prints
 * the message to the server log otherwise, so development needs no account.
 * The outbox in `email-outbox.ts` adds retries and unsubscribe headers.
 */
export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  headers?: Record<string, string>;
};

export type EmailResult = { ok: boolean; error?: string };

export async function sendEmail(message: EmailMessage): Promise<EmailResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.OTP_EMAIL_FROM;

  if (!key || !from) {
    console.log(`\n[email:console] to=${message.to}\nsubject=${message.subject}\n${message.text}\n`);
    return { ok: true };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...(message.headers ?? {}),
      },
      body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text }),
    });
    if (!res.ok) {
      const body = await res.text();
      console.error("Email failed", res.status, body);
      return { ok: false, error: `HTTP ${res.status}: ${body.slice(0, 500)}` };
    }
    return { ok: true };
  } catch (error) {
    // A failed email must not undo the action that asked for it.
    console.error("Email failed", error);
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
