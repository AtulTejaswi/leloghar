/**
 * OTP delivery is behind an interface so the rest of the code does not care
 * how a code travels. Two implementations:
 *  - console: prints the code in the server log. Development only.
 *  - http: calls a real email (Resend) or SMS (any Indian DLT gateway) API.
 * The provider is chosen once, from the OTP_PROVIDER env var.
 */
export type OtpChannelName = "EMAIL" | "PHONE";

export type OtpMessage = {
  channel: OtpChannelName;
  destination: string;
  code: string;
  purpose: "SIGNUP" | "PASSWORD_RESET" | "GUEST_ENQUIRY";
  minutesValid: number;
};

export type OtpProvider = {
  readonly name: string;
  send(message: OtpMessage): Promise<void>;
};

function body(message: OtpMessage): string {
  const what =
    message.purpose === "SIGNUP"
      ? "verify your account"
      : message.purpose === "GUEST_ENQUIRY"
        ? "confirm your enquiry"
        : "reset your password";
  return `Your Leloghar code to ${what} is ${message.code}. It expires in ${message.minutesValid} minutes. Do not share it.`;
}

export const consoleProvider: OtpProvider = {
  name: "console",
  async send(message) {
    // Deliberately noisy: in development this is the only way to see the code.
    console.log(
      `\n[OTP:console] to=${message.destination} channel=${message.channel} purpose=${message.purpose} code=${message.code} (valid ${message.minutesValid} min)\n`,
    );
  },
};

/** Real provider. Requires RESEND_API_KEY for email and SMS_API_* for SMS. */
export const httpProvider: OtpProvider = {
  name: "http",
  async send(message) {
    const text = body(message);

    if (message.channel === "EMAIL") {
      const key = process.env.RESEND_API_KEY;
      const from = process.env.OTP_EMAIL_FROM;
      if (!key || !from) throw new Error("RESEND_API_KEY and OTP_EMAIL_FROM are required for email OTP");

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to: [message.destination],
          subject: `Leloghar code: ${message.code}`,
          text,
        }),
      });
      if (!res.ok) throw new Error(`Email provider failed: ${res.status} ${await res.text()}`);
      return;
    }

    const url = process.env.SMS_API_URL;
    const key = process.env.SMS_API_KEY;
    const sender = process.env.SMS_SENDER_ID;
    if (!url || !key) throw new Error("SMS_API_URL and SMS_API_KEY are required for SMS OTP");

    // Generic shape. Each Indian gateway differs slightly; adapt this one call.
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ sender, to: message.destination, message: text }),
    });
    if (!res.ok) throw new Error(`SMS provider failed: ${res.status} ${await res.text()}`);
  },
};

export function getOtpProvider(): OtpProvider {
  return process.env.OTP_PROVIDER === "http" ? httpProvider : consoleProvider;
}

export function isDeveloperProvider(): boolean {
  return getOtpProvider().name === "console";
}
