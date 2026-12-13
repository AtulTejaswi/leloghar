import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import {
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_LIMIT,
  issueOtp,
  verifyOtp,
} from "@/server/auth/otp";
import { consumeRateLimit } from "@/server/auth/rate-limit";
import { isAllowedRole } from "@/server/auth/require";
import { signupSchema, loginSchema, resetPasswordSchema } from "@/server/auth/validation";
import { createTicketValue, readTicketValue } from "@/server/auth/ticket";
import { createTestUser, unique, TEST_PASSWORD } from "./setup";

describe("passwords", () => {
  it("never stores the plain password", async () => {
    const hash = await hashPassword(TEST_PASSWORD);
    expect(hash).not.toContain(TEST_PASSWORD);
    expect(await verifyPassword(TEST_PASSWORD, hash)).toBe(true);
    expect(await verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("fails closed on a malformed hash", async () => {
    expect(await verifyPassword(TEST_PASSWORD, "not-a-bcrypt-hash")).toBe(false);
  });
});

describe("OTP verification", () => {
  it("accepts the correct code once, then reports no active code", async () => {
    const user = await createTestUser();
    const issued = await issueOtp({
      userId: user.id,
      purpose: "SIGNUP",
      channel: "EMAIL",
      destination: user.email as string,
    });
    expect(issued.ok).toBe(true);
    const code = issued.ok ? (issued.devCode as string) : "";

    expect(await verifyOtp({ userId: user.id, purpose: "SIGNUP", code })).toEqual({ ok: true });
    // A second use of the same code must fail.
    expect(await verifyOtp({ userId: user.id, purpose: "SIGNUP", code })).toEqual({
      ok: false,
      reason: "NO_CODE",
    });
  });

  it("rejects a wrong code and counts the attempt", async () => {
    const user = await createTestUser();
    await issueOtp({ userId: user.id, purpose: "SIGNUP", channel: "EMAIL", destination: user.email as string });

    const wrong = await verifyOtp({ userId: user.id, purpose: "SIGNUP", code: "000000" });
    expect(wrong).toEqual({ ok: false, reason: "WRONG_CODE" });

    const row = await db.otpCode.findFirst({ where: { userId: user.id } });
    expect(row?.attempts).toBe(1);
  });

  it("stops after the maximum number of wrong tries", async () => {
    const user = await createTestUser();
    await issueOtp({ userId: user.id, purpose: "SIGNUP", channel: "EMAIL", destination: user.email as string });

    for (let attempt = 0; attempt < OTP_MAX_ATTEMPTS; attempt += 1) {
      await verifyOtp({ userId: user.id, purpose: "SIGNUP", code: "111111" });
    }
    const result = await verifyOtp({ userId: user.id, purpose: "SIGNUP", code: "111111" });
    expect(result).toEqual({ ok: false, reason: "TOO_MANY_ATTEMPTS" });
  });

  it("rejects an expired code", async () => {
    const user = await createTestUser();
    const issued = await issueOtp({
      userId: user.id,
      purpose: "SIGNUP",
      channel: "EMAIL",
      destination: user.email as string,
    });
    const code = issued.ok ? (issued.devCode as string) : "";

    await db.otpCode.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    expect(await verifyOtp({ userId: user.id, purpose: "SIGNUP", code })).toEqual({
      ok: false,
      reason: "EXPIRED",
    });
  });

  it("refuses a fourth send within the hour", async () => {
    const user = await createTestUser();
    for (let send = 0; send < OTP_RESEND_LIMIT; send += 1) {
      const result = await issueOtp({
        userId: user.id,
        purpose: "SIGNUP",
        channel: "EMAIL",
        destination: user.email as string,
      });
      expect(result.ok).toBe(true);
    }

    const blocked = await issueOtp({
      userId: user.id,
      purpose: "SIGNUP",
      channel: "EMAIL",
      destination: user.email as string,
    });
    expect(blocked).toMatchObject({ ok: false, reason: "RESEND_LIMIT" });
  });

  it("does not accept a reset code for sign-up", async () => {
    const user = await createTestUser();
    const issued = await issueOtp({
      userId: user.id,
      purpose: "PASSWORD_RESET",
      channel: "EMAIL",
      destination: user.email as string,
    });
    const code = issued.ok ? (issued.devCode as string) : "";

    expect(await verifyOtp({ userId: user.id, purpose: "SIGNUP", code })).toEqual({
      ok: false,
      reason: "NO_CODE",
    });
  });
});

describe("rate limiting", () => {
  it("allows the limit and blocks the next hit", async () => {
    const bucket = unique("test-bucket");
    expect((await consumeRateLimit(bucket, 3, 60_000)).allowed).toBe(true);
    expect((await consumeRateLimit(bucket, 3, 60_000)).allowed).toBe(true);
    expect((await consumeRateLimit(bucket, 3, 60_000)).allowed).toBe(true);
    const blocked = await consumeRateLimit(bucket, 3, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("forgets hits older than the window", async () => {
    const bucket = unique("test-window");
    await consumeRateLimit(bucket, 1, 1000, new Date(Date.now() - 5000));
    expect((await consumeRateLimit(bucket, 1, 1000)).allowed).toBe(true);
  });
});

describe("sign-up validation", () => {
  const base = {
    name: "Asha Kulkarni",
    accountType: "SEEKER" as const,
    channel: "EMAIL" as const,
    email: "asha@example.com",
    phone: "",
    password: "longenough1",
    acceptTerms: true,
  };

  it("accepts a valid email sign-up", () => {
    expect(signupSchema.safeParse(base).success).toBe(true);
  });

  it("rejects a short password", () => {
    const result = signupSchema.safeParse({ ...base, password: "short" });
    expect(result.success).toBe(false);
  });

  it("requires the terms checkbox", () => {
    const result = signupSchema.safeParse({ ...base, acceptTerms: false });
    expect(result.success).toBe(false);
  });

  it("rejects a phone number that is not Indian mobile", () => {
    const result = signupSchema.safeParse({ ...base, channel: "PHONE", phone: "12345" });
    expect(result.success).toBe(false);
  });

  it("accepts a valid phone sign-up", () => {
    const result = signupSchema.safeParse({ ...base, channel: "PHONE", phone: "+91 98765 43210" });
    expect(result.success).toBe(true);
  });

  it("rejects an account type the form cannot send", () => {
    const result = signupSchema.safeParse({ ...base, accountType: "AGENT" });
    expect(result.success).toBe(false);
  });

  it("rejects mismatched new passwords", () => {
    const result = resetPasswordSchema.safeParse({ password: "longenough1", confirm: "longenough2" });
    expect(result.success).toBe(false);
  });

  it("requires a login identifier", () => {
    expect(loginSchema.safeParse({ identifier: "", password: "x" }).success).toBe(false);
  });
});

describe("roles and access", () => {
  it("an agent application does not change the role", async () => {
    const user = await createTestUser();
    await db.agentApplication.create({
      data: { userId: user.id, agencyName: "Kothrud Homes" },
    });
    const after = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after.role).toBe("SEEKER");
  });

  it("allows any role when no role is required", () => {
    expect(isAllowedRole("SEEKER")).toBe(true);
    expect(isAllowedRole("OWNER", ["SEEKER", "OWNER"])).toBe(true);
  });

  it("refuses a role that is not on the list", () => {
    expect(isAllowedRole("SEEKER", "ADMIN")).toBe(false);
    expect(isAllowedRole("OWNER", ["ADMIN"])).toBe(false);
  });
});

describe("reset ticket", () => {
  it("round-trips a valid ticket", () => {
    const value = createTicketValue("user_123");
    expect(readTicketValue(value)).toBe("user_123");
  });

  it("rejects a tampered ticket", () => {
    const value = createTicketValue("user_123");
    const [id, expiry, signature] = value.split(".");
    expect(readTicketValue(`${id}.${expiry}.${signature.slice(0, -2)}xx`)).toBeNull();
    expect(readTicketValue(`user_999.${expiry}.${signature}`)).toBeNull();
  });

  it("rejects an expired ticket", () => {
    const value = createTicketValue("user_123", new Date(Date.now() - 60 * 60 * 1000));
    expect(readTicketValue(value)).toBeNull();
  });
});
