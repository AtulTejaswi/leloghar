/**
 * One small email helper. It uses Resend when RESEND_API_KEY is set and prints
 * the message to the server log otherwise, so development needs no account.
 * At launch this is the place to add a queue and a retry (Phase 5).
 */
export type EmailMessage = { to: string; subject: string; text: string };

export async function sendEmail(message: EmailMessage): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.OTP_EMAIL_FROM;

  if (!key || !from) {
    console.log(`\n[email:console] to=${message.to}\nsubject=${message.subject}\n${message.text}\n`);
    return true;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text }),
    });
    if (!res.ok) {
      console.error("Email failed", res.status, await res.text());
      return false;
    }
    return true;
  } catch (error) {
    // A failed email must not undo the moderation decision.
    console.error("Email failed", error);
    return false;
  }
}
