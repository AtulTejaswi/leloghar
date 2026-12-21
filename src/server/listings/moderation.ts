export type DescriptionFlag = {
  type: "phone" | "url" | "email";
  label: string;
  value: string;
};

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const URL_RE = /(?:https?:\/\/|www\.)[^\s<>"']+/gi;
const BARE_DOMAIN_RE = /\b[a-z0-9][a-z0-9-]{0,62}\.(?:com|in|net|org|co|io|me|xyz|info|shop|site|online)\b/gi;
const PHONE_RE = /(?<![\d+])(?:\+?91[\s-]?)?[6-9]\d{9}(?!\d)/g;
const SPACED_PHONE_RE = /(?<![\d+])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]\d{5}(?!\d)/g;

function pushUnique(out: DescriptionFlag[], seen: Set<string>, flag: DescriptionFlag) {
  const key = `${flag.type}:${flag.value.toLowerCase()}`;
  if (seen.has(key)) return;
  seen.add(key);
  out.push(flag);
}

/**
 * Plain-text screening hint for moderators: descriptions should not carry
 * phone numbers, email addresses or links. It is a hint, never an automatic
 * rejection, because numbers can also be prices or sizes.
 */
export function flagDescription(text: string): DescriptionFlag[] {
  const out: DescriptionFlag[] = [];
  const seen = new Set<string>();
  if (!text) return out;

  for (const match of text.matchAll(EMAIL_RE)) {
    pushUnique(out, seen, { type: "email", label: "Email address", value: match[0] });
  }
  for (const match of text.matchAll(URL_RE)) {
    pushUnique(out, seen, { type: "url", label: "Link", value: match[0] });
  }
  // Bare domains, but skip those inside an email or a full URL already found.
  const covered = out.filter((f) => f.type === "url" || f.type === "email").map((f) => f.value.toLowerCase());
  for (const match of text.matchAll(BARE_DOMAIN_RE)) {
    const value = match[0];
    if (covered.some((part) => part.includes(value.toLowerCase()))) continue;
    pushUnique(out, seen, { type: "url", label: "Link", value });
  }
  for (const match of text.matchAll(SPACED_PHONE_RE)) {
    pushUnique(out, seen, { type: "phone", label: "Phone number", value: match[0] });
  }
  for (const match of text.matchAll(PHONE_RE)) {
    if (out.some((f) => f.type === "phone" && f.value.replace(/\D/g, "").includes(match[0].replace(/\D/g, "")))) {
      continue;
    }
    pushUnique(out, seen, { type: "phone", label: "Phone number", value: match[0] });
  }
  return out;
}
