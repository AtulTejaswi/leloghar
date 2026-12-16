type Tone = "neutral" | "brand" | "warn" | "danger" | "success" | "accent" | "info";
export type BadgePreset = "owner" | "agent" | "verified" | "new" | "sponsored";

const tones: Record<Tone, string> = {
  neutral: "border-line bg-page text-ink-soft",
  brand: "border-brand/25 bg-brand-soft text-brand-dark",
  warn: "border-warn-border bg-warn-soft text-accent-dark",
  danger: "border-danger-border bg-danger-soft text-danger",
  success: "border-success-border bg-success-soft text-success",
  accent: "border-accent/40 bg-accent text-ink-deep",
  info: "border-info-border bg-info-soft text-info",
};

/** One look for the labels used across cards, detail pages and admin. */
const presets: Record<BadgePreset, { label: string; tone: Tone }> = {
  owner: { label: "Owner", tone: "neutral" },
  agent: { label: "Agent", tone: "info" },
  verified: { label: "Phone verified", tone: "success" },
  new: { label: "New", tone: "brand" },
  sponsored: { label: "Sponsored", tone: "accent" },
};

export function Badge({
  children,
  tone,
  preset,
}: {
  children?: React.ReactNode;
  tone?: Tone;
  preset?: BadgePreset;
}) {
  const chosen = preset ? presets[preset] : null;
  const style = chosen ? chosen.tone : (tone ?? "neutral");
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium leading-5 ${tones[style]}`}
    >
      {children ?? chosen?.label}
    </span>
  );
}
