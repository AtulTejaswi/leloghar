type Tone = "neutral" | "brand" | "warn" | "danger" | "success" | "accent";

const tones: Record<Tone, string> = {
  neutral: "border-line bg-page text-ink-soft",
  brand: "border-brand/25 bg-brand-soft text-brand-dark",
  warn: "border-[#e3c58b] bg-accent-soft text-accent-dark",
  danger: "border-danger/25 bg-[#fbe9e7] text-danger",
  success: "border-success/25 bg-success-soft text-success",
  accent: "border-accent/40 bg-accent text-[var(--color-ink-deep)]",
};

export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: Tone }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium leading-5 ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
