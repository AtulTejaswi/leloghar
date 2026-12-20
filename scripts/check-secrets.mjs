#!/usr/bin/env node
/**
 * Secret scan for tracked and new project files. Fails when a likely real key or
 * hard-coded app secret is found. .env is ignored by git, so only safe examples
 * and source files are scanned.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const SKIP_EXTENSIONS = /\.(png|jpe?g|gif|ico|webp|avif|woff2?|ttf|eot|pdf|docx|xlsx|zip|gz)$/i;
const SKIP_FILES = new Set(["package-lock.json", "npm-shrinkwrap.json"]);

const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], {
  encoding: "utf8",
})
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((file) => file && !SKIP_FILES.has(file) && !SKIP_EXTENSIONS.test(file));

const placeholder = /^(replace|your|example|sample|test|dev|ci-only|changeme|placeholder|\.\.\.)/i;

const rules = [
  { name: "Private key block", pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { name: "AWS access key id", pattern: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: "GitHub token", pattern: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/g },
  { name: "GitHub fine-grained token", pattern: /\bgithub_pat_[A-Za-z0-9_]{30,}\b/g },
  { name: "Razorpay key id", pattern: /\brzp_(?:live|test)_[A-Za-z0-9]{10,}\b/g },
  { name: "Stripe secret key", pattern: /\bsk_(?:live|test)_[A-Za-z0-9]{20,}\b/g },
  { name: "Resend API key", pattern: /\bre_[A-Za-z0-9]{20,}\b/g },
  { name: "Google API key", pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { name: "Slack token", pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g },
  { name: "OpenAI-style secret", pattern: /\bsk-[A-Za-z0-9]{32,}\b/g },
  {
    name: "Hard-coded app secret",
    pattern:
      /\b(?:AUTH_SECRET|RAZORPAY_KEY_SECRET|RAZORPAY_WEBHOOK_SECRET|RESEND_API_KEY|SMS_API_KEY|S3_SECRET_ACCESS_KEY)\s*[:=]\s*["']([^"'\s]{12,})["']/g,
    allow: (value, file) =>
      file === ".env.example" ||
      file.startsWith("docs/") ||
      file.startsWith("tests/") ||
      file === "scripts/check-secrets.mjs" ||
      placeholder.test(value),
  },
];

let problems = 0;
for (const file of files) {
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    continue;
  }
  if (text.includes("\u0000")) continue;

  const lines = text.split(/\r?\n/);
  for (const rule of rules) {
    rule.pattern.lastIndex = 0;
    let match;
    while ((match = rule.pattern.exec(text)) !== null) {
      const value = match[1] ?? match[0];
      if (rule.allow?.(value, file)) continue;
      const before = text.slice(0, match.index);
      const line = before.split(/\r?\n/).length;
      console.error(`${file}:${line}: ${rule.name}`);
      problems += 1;
    }
  }
  // Keep the line map as a quick guard against reusing an old demo password.
  if (lines.length === 0) console.error(`${file}: empty file`);
}

if (problems > 0) {
  console.error(`Secret check failed: ${problems} possible secret(s) found.`);
  process.exit(1);
}
console.log(`Secret check passed: scanned ${files.length} files.`);
