"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { beginSession, clearSession, getCurrentUser } from "@/server/auth/session";
import { endAllSessions } from "@/server/auth/session-core";
import { issueOtp, verifyOtp } from "@/server/auth/otp";
import { consumeRateLimit } from "@/server/auth/rate-limit";
import { clearResetTicket, getResetUserId, setResetTicket } from "@/server/auth/ticket";
import {
  agentApplicationSchema,
  fieldErrors,
  loginSchema,
  otpSchema,
  profileSchema,
  resetPasswordSchema,
  resetRequestSchema,
  signupSchema,
} from "@/server/auth/validation";

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  notice?: string;
  /** Values to put back in the form after an error. Never includes a password. */
  values?: Record<string, string>;
};

/** Text fields we echo back so the user does not retype them. */
function keepValues(formData: FormData, names: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of names) {
    const value = formData.get(name);
    if (typeof value === "string") out[name] = value;
  }
  return out;
}

const SIGNUP_FIELDS = ["name", "email", "phone", "accountType", "channel"];

async function clientIp(): Promise<string> {
  const h = await headers();
  return (
    h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "127.0.0.1"
  );
}

/** Only allow in-app paths as a post-login destination. Blocks open redirects. */
function safeNext(value: string | undefined | null): string | null {
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

function normaliseIdentifier(raw: string): { email?: string; phone?: string } {
  const value = raw.trim();
  if (value.includes("@")) return { email: value.toLowerCase() };
  const digits = value.replace(/[\s-]/g, "").replace(/^\+91/, "");
  return { phone: digits };
}

export async function signupAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ip = await clientIp();
  const limit = await consumeRateLimit(`signup:${ip}`, 5, 60 * 60 * 1000);
  if (!limit.allowed) {
    return { error: "Too many accounts created from this connection. Try again later." };
  }

  const parsed = signupSchema.safeParse({
    name: formData.get("name"),
    accountType: formData.get("accountType"),
    channel: formData.get("channel"),
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? "",
    password: formData.get("password"),
    acceptTerms: formData.get("acceptTerms") === "on",
  });

  if (!parsed.success) {
    return { fieldErrors: fieldErrors(parsed.error), values: keepValues(formData, SIGNUP_FIELDS) };
  }

  const data = parsed.data;
  const email = data.channel === "EMAIL" ? data.email.trim().toLowerCase() : null;
  const phone =
    data.channel === "PHONE" ? data.phone.replace(/[\s-]/g, "").replace(/^\+91/, "") : null;

  if (email) {
    const exists = await db.user.findUnique({ where: { email }, select: { id: true } });
    if (exists)
      return {
        fieldErrors: { email: "This email already has an account. Try logging in." },
        values: keepValues(formData, SIGNUP_FIELDS),
      };
  }
  if (phone) {
    const exists = await db.user.findUnique({ where: { phone }, select: { id: true } });
    if (exists)
      return {
        fieldErrors: { phone: "This number already has an account. Try logging in." },
        values: keepValues(formData, SIGNUP_FIELDS),
      };
  }

  const user = await db.user.create({
    data: {
      name: data.name,
      email,
      phone,
      passwordHash: await hashPassword(data.password),
      // Agent and admin are granted later, never chosen here.
      role: data.accountType,
    },
  });

  const h = await headers();
  await beginSession(user.id, { ip, userAgent: h.get("user-agent") });

  const otp = await issueOtp({
    userId: user.id,
    purpose: "SIGNUP",
    channel: data.channel,
    destination: (data.channel === "EMAIL" ? email : phone) as string,
  });

  if (!otp.ok) {
    return { error: "Account created, but we could not send the code. Open the verify page to try again." };
  }

  redirect("/verify");
}

export async function verifyOtpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const parsed = otpSchema.safeParse({ code: formData.get("code") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const result = await verifyOtp({ userId: user.id, purpose: "SIGNUP", code: parsed.data.code });

  if (!result.ok) {
    const messages: Record<string, string> = {
      NO_CODE: "No active code. Send a new one.",
      EXPIRED: "This code has expired. Send a new one.",
      TOO_MANY_ATTEMPTS: "Too many wrong tries. Send a new code.",
      WRONG_CODE: "That code is not correct.",
    };
    return { error: messages[result.reason] };
  }

  await db.user.update({
    where: { id: user.id },
    data: user.email
      ? { emailVerifiedAt: new Date() }
      : { phoneVerifiedAt: new Date() },
  });

  redirect("/account/profile?verified=1");
}

export async function resendOtpAction(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const channel = user.email ? "EMAIL" : "PHONE";
  const destination = (user.email ?? user.phone) as string;

  const result = await issueOtp({ userId: user.id, purpose: "SIGNUP", channel, destination });
  if (!result.ok) {
    redirect(result.reason === "RESEND_LIMIT" ? "/verify?resend=limit" : "/verify?resend=failed");
  }
  redirect("/verify?resent=1");
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({
    identifier: formData.get("identifier"),
    password: formData.get("password"),
    next: formData.get("next") ?? "",
  });
  if (!parsed.success)
    return {
      fieldErrors: fieldErrors(parsed.error),
      values: keepValues(formData, ["identifier", "next"]),
    };

  const { identifier, password } = parsed.data;
  const next = safeNext(parsed.data.next);
  const ip = await clientIp();

  // Rate limit by IP so one attacker cannot hammer many accounts.
  const ipLimit = await consumeRateLimit(`login-ip:${ip}`, 20, 15 * 60 * 1000);
  if (!ipLimit.allowed) {
    return { error: "Too many login attempts. Wait a few minutes and try again." };
  }

  const where = normaliseIdentifier(identifier);
  const user = await db.user.findFirst({
    where: where.email ? { email: where.email } : { phone: where.phone },
  });

  if (!user) {
    // Do the same work as a real check so timing does not reveal whether the account exists.
    await verifyPassword(password, "$2b$12$0000000000000000000000000000000000000000000000000000");
    return { error: "Email or password is not correct.", values: { identifier } };
  }

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    // Locked accounts do not need the identifier echoed back, but the field stays filled anyway.

    const minutes = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
    return {
      error: `This account is locked for ${minutes} more minute${minutes === 1 ? "" : "s"}.`,
      values: { identifier },
    };
  }

  if (user.status !== "ACTIVE") {
    return { error: "This account is not active. Contact support." };
  }

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    const failures = user.failedLoginCount + 1;
    const lock = failures >= 5;
    await db.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: lock ? 0 : failures,
        lockedUntil: lock ? new Date(Date.now() + 15 * 60 * 1000) : null,
      },
    });
    return {
      error: lock
        ? "Too many wrong attempts. This account is locked for 15 minutes."
        : "Email or password is not correct.",
      values: { identifier },
    };
  }

  await db.user.update({
    where: { id: user.id },
    data: { failedLoginCount: 0, lockedUntil: null },
  });

  const h = await headers();
  await beginSession(user.id, { ip, userAgent: h.get("user-agent") });

  if (!user.emailVerifiedAt && !user.phoneVerifiedAt) redirect("/verify");
  redirect(next ?? "/account/profile");
}

export async function logoutAction(): Promise<void> {
  await clearSession();
  redirect("/");
}

export async function requestPasswordResetAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = resetRequestSchema.safeParse({ identifier: formData.get("identifier") });
  if (!parsed.success)
    return { fieldErrors: fieldErrors(parsed.error), values: keepValues(formData, ["identifier"]) };

  const ip = await clientIp();
  const ipLimit = await consumeRateLimit(`reset-ip:${ip}`, 10, 60 * 60 * 1000);
  if (!ipLimit.allowed) return { error: "Too many reset requests. Try again later." };

  const where = normaliseIdentifier(parsed.data.identifier);
  const user = await db.user.findFirst({
    where: where.email ? { email: where.email } : { phone: where.phone },
  });

  // Same answer either way, so nobody can use this page to discover accounts.
  if (user) {
    const channel = user.email ? "EMAIL" : "PHONE";
    await issueOtp({
      userId: user.id,
      purpose: "PASSWORD_RESET",
      channel,
      destination: (user.email ?? user.phone) as string,
    });
    await setResetTicket(user.id);
  }

  redirect("/reset-password");
}

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const userId = await getResetUserId();
  if (!userId) {
    return { error: "This reset link expired. Start again from Forgot password." };
  }

  const code = otpSchema.safeParse({ code: formData.get("code") });
  const passwords = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });

  if (!code.success || !passwords.success) {
    const errors = {
      ...(code.success ? {} : fieldErrors(code.error)),
      ...(passwords.success ? {} : fieldErrors(passwords.error)),
    };
    return { fieldErrors: errors, values: keepValues(formData, ["code"]) };
  }

  const check = await verifyOtp({ userId, purpose: "PASSWORD_RESET", code: code.data.code });
  if (!check.ok) {
    const messages: Record<string, string> = {
      NO_CODE: "No active code. Start again from Forgot password.",
      EXPIRED: "This code has expired. Start again from Forgot password.",
      TOO_MANY_ATTEMPTS: "Too many wrong tries. Start again from Forgot password.",
      WRONG_CODE: "That code is not correct.",
    };
    return { error: messages[check.reason], values: keepValues(formData, ["code"]) };
  }

  await db.user.update({
    where: { id: userId },
    data: {
      passwordHash: await hashPassword(passwords.data.password),
      failedLoginCount: 0,
      lockedUntil: null,
    },
  });

  // Every other browser must log in again after a password reset.
  await endAllSessions(userId);
  await clearResetTicket();

  const h = await headers();
  await beginSession(userId, { ip: await clientIp(), userAgent: h.get("user-agent") });
  redirect("/account/profile?reset=1");
}

export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const parsed = profileSchema.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone") ?? "",
    notifyEmail: formData.get("notifyEmail") === "on",
    notifySms: formData.get("notifySms") === "on",
    notifySavedSearches: formData.get("notifySavedSearches") === "on",
    notifyExpiryReminders: formData.get("notifyExpiryReminders") === "on",
  });
  if (!parsed.success)
    return {
      fieldErrors: fieldErrors(parsed.error),
      values: keepValues(formData, ["name", "phone"]),
    };

  const newPhone = parsed.data.phone === "" ? null : parsed.data.phone;
  const phoneChanged = newPhone !== user.phone;

  if (newPhone && phoneChanged) {
    const taken = await db.user.findUnique({ where: { phone: newPhone }, select: { id: true } });
    if (taken)
      return {
        fieldErrors: { phone: "This number is used by another account." },
        values: keepValues(formData, ["name", "phone"]),
      };
  }

  await db.user.update({
    where: { id: user.id },
    data: {
      name: parsed.data.name,
      phone: newPhone,
      notifyEmail: parsed.data.notifyEmail,
      notifySms: parsed.data.notifySms,
      notifySavedSearches: parsed.data.notifySavedSearches,
      notifyExpiryReminders: parsed.data.notifyExpiryReminders,
      // A changed number is unverified again. Never keep a stale verified flag.
      ...(phoneChanged ? { phoneVerifiedAt: null } : {}),
    },
  });

  if (phoneChanged && newPhone) {
    await issueOtp({ userId: user.id, purpose: "SIGNUP", channel: "PHONE", destination: newPhone });
    redirect("/verify?phoneChanged=1");
  }

  return { notice: "Profile saved." };
}

export async function applyAgentAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/apply-agent");

  const parsed = agentApplicationSchema.safeParse({
    agencyName: formData.get("agencyName"),
    reraNumber: formData.get("reraNumber"),
    contactNote: formData.get("contactNote") ?? "",
  });
  if (!parsed.success)
    return {
      fieldErrors: fieldErrors(parsed.error),
      values: keepValues(formData, ["agencyName", "reraNumber", "contactNote"]),
    };

  const pending = await db.agentApplication.findFirst({
    where: { userId: user.id, status: "PENDING" },
    select: { id: true },
  });
  if (pending) return { notice: "You already have an application in review." };

  await db.agentApplication.create({
    data: {
      userId: user.id,
      agencyName: parsed.data.agencyName,
      reraNumber: parsed.data.reraNumber ?? null,
      contactNote: parsed.data.contactNote,
    },
  });

  return { notice: "Application sent. An admin will review it." };
}
