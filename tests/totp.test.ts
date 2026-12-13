import { describe, expect, it } from "vitest";
import {
  base32Decode,
  base32Encode,
  generateRecoveryCodes,
  generateTotpSecret,
  otpauthUrl,
  totpCode,
  totpStep,
  verifyTotpCode,
} from "@/server/auth/totp";

/** The test secret from RFC 6238, written as text then encoded the way apps do. */
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890"));

describe("base32", () => {
  it("round trips bytes", () => {
    const bytes = Buffer.from("Leloghar admin");
    expect(base32Decode(base32Encode(bytes)).toString()).toBe("Leloghar admin");
  });

  it("ignores spaces and case", () => {
    const encoded = generateTotpSecret();
    const spaced = `${encoded.slice(0, 4)} ${encoded.slice(4).toLowerCase()}`;
    expect(base32Decode(spaced).equals(base32Decode(encoded))).toBe(true);
  });
});

describe("TOTP codes", () => {
  // RFC 6238 Appendix B, SHA-1, the last six digits of each 8-digit vector.
  const vectors: { seconds: number; code: string }[] = [
    { seconds: 59, code: "287082" },
    { seconds: 1111111109, code: "081804" },
    { seconds: 1111111111, code: "050471" },
    { seconds: 1234567890, code: "005924" },
    { seconds: 2000000000, code: "279037" },
    { seconds: 20000000000, code: "353130" },
  ];

  it("matches the published test vectors", () => {
    for (const vector of vectors) {
      const step = Math.floor(vector.seconds / 30);
      expect(totpCode(RFC_SECRET, step)).toBe(vector.code);
    }
  });

  it("accepts the current code and the one before it", () => {
    const now = new Date("2026-12-13T10:00:05Z");
    const current = totpStep(now);
    expect(verifyTotpCode(RFC_SECRET, totpCode(RFC_SECRET, current), { now })).not.toBeNull();
    expect(verifyTotpCode(RFC_SECRET, totpCode(RFC_SECRET, current - 1), { now })).not.toBeNull();
  });

  it("refuses a code from far away in time", () => {
    const now = new Date("2026-12-13T10:00:05Z");
    const current = totpStep(now);
    expect(verifyTotpCode(RFC_SECRET, totpCode(RFC_SECRET, current - 5), { now })).toBeNull();
  });

  it("refuses a code that was already used", () => {
    const now = new Date("2026-12-13T10:00:05Z");
    const step = totpStep(now);
    const code = totpCode(RFC_SECRET, step);
    expect(verifyTotpCode(RFC_SECRET, code, { now, lastUsedStep: step })).toBeNull();
  });

  it("gives a different code for each step", () => {
    const step = totpStep(new Date("2026-12-13T10:00:05Z"));
    expect(totpCode(RFC_SECRET, step)).not.toBe(totpCode(RFC_SECRET, step + 1));
  });
});

describe("setup helpers", () => {
  it("builds an otpauth link an app can read", () => {
    const link = otpauthUrl({ issuer: "Leloghar", account: "a@b.com", secret: "ABCDEF234567" });
    expect(link.startsWith("otpauth://totp/Leloghar:a%40b.com?")).toBe(true);
    expect(link).toContain("secret=ABCDEF234567");
    expect(link).toContain("period=30");
  });

  it("makes unique recovery codes that are easy to read out", () => {
    const codes = generateRecoveryCodes(8);
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
    for (const code of codes) expect(code).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  });
});
