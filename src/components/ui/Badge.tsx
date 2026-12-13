type Tone = "neutral" | "brand" | "warn" | "danger";

const tones: Record<Tone, string> = {
  neutral: "border-line bg-page text-ink-soft",
  brand: "border-brand/30 bg-brand-soft text-brand-dark",
  warn: "border-warn/30 bg-[#fdf6e6] text-warn",
  danger: "border-danger/30 bg-[#fdeceb] text-danger",
};

export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: Tone }) {
  return (
    <span className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}
