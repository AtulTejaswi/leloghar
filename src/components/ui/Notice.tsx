import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

type Tone = "success" | "info" | "warn" | "danger" | "neutral";

const tones: Record<Tone, string> = {
  success: "border-success-border bg-success-soft text-brand-dark",
  info: "border-info-border bg-info-soft text-info",
  warn: "border-warn-border bg-warn-soft text-warn",
  danger: "border-danger-border bg-danger-soft text-danger",
  neutral: "border-line bg-surface text-ink-soft",
};

const icons: Record<Tone, IconName | null> = {
  success: "check-circle",
  info: null,
  warn: null,
  danger: null,
  neutral: null,
};

/**
 * The one alert/status box. Success and info announce politely; warnings and
 * errors interrupt with role="alert".
 */
export function Notice({
  tone = "neutral",
  children,
  action,
  className = "",
}: {
  tone?: Tone;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const glyph = icons[tone];
  return (
    <div
      role={tone === "danger" || tone === "warn" ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-[var(--radius-sm)] border px-3 py-2.5 text-sm ${tones[tone]} ${className}`}
    >
      {glyph ? <Icon name={glyph} size={16} className="mt-0.5" /> : null}
      <div className="min-w-0 flex-1">{children}</div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
