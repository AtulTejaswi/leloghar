import { z } from "zod";
import { reraNumberSchema } from "@/lib/rera";

/** Shared validation. The form and the server use these same schemas. */

const email = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email like name@example.com")
  .max(200);

const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .refine((v) => /^(\+91)?[6-9]\d{9}$/.test(v), "Enter a 10-digit Indian mobile number");

export const signupSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your name").max(80, "Name is too long"),
    accountType: z.enum(["SEEKER", "OWNER"], {
      message: "Choose how you will use Leloghar",
    }),
    channel: z.enum(["EMAIL", "PHONE"], { message: "Choose email or mobile" }),
    email: z.string().trim().optional().default(""),
    phone: z.string().trim().optional().default(""),
    password: z.string().min(8, "Use at least 8 characters").max(72, "Use 72 characters or fewer"),
    acceptTerms: z
      .boolean()
      .refine((value) => value === true, { message: "Please accept the terms to continue" }),
  })
  .superRefine((value, ctx) => {
    if (value.channel === "EMAIL") {
      const parsed = email.safeParse(value.email);
      if (!parsed.success) {
        ctx.addIssue({ code: "custom", path: ["email"], message: parsed.error.issues[0].message });
      }
    } else {
      const parsed = phone.safeParse(value.phone);
      if (!parsed.success) {
        ctx.addIssue({ code: "custom", path: ["phone"], message: parsed.error.issues[0].message });
      }
    }
  });

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Enter your email or mobile number").max(200),
  password: z.string().min(1, "Enter your password").max(72),
  next: z.string().trim().optional().default(""),
});

export const otpSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code"),
});

export const resetRequestSchema = z.object({
  identifier: z.string().trim().min(3, "Enter your email or mobile number").max(200),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters").max(72),
    confirm: z.string().min(1, "Repeat the password").max(72),
  })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "The two passwords do not match",
  });

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  phone: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((v) => v.replace(/[\s-]/g, ""))
    .refine(
      (v) => v === "" || /^(\+91)?[6-9]\d{9}$/.test(v),
      "Enter a 10-digit Indian mobile number",
    ),
  notifyEmail: z.coerce.boolean().default(false),
  notifySms: z.coerce.boolean().default(false),
  notifySavedSearches: z.coerce.boolean().default(false),
  notifyExpiryReminders: z.coerce.boolean().default(false),
});

export const agentApplicationSchema = z.object({
  agencyName: z.string().trim().min(2, "Enter your agency name").max(120),
  reraNumber: reraNumberSchema,
  contactNote: z.string().trim().max(500, "Keep it under 500 characters").optional().default(""),
});

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
