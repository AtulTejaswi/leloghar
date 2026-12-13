import type { ReactNode } from "react";

type Variant = "flat" | "raised" | "tinted";

const variants: Record<Variant, string> = {
  flat: "border border-line bg-surface",
  raised: "border border-line bg-surface shadow-[var(--shadow-card)]",
  tinted: "border border-clay/20 bg-clay-soft",
};

export function Card({
  children,
  className = "",
  as: Tag = "div",
  variant = "flat",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "article" | "li";
  variant?: Variant;
}) {
  return <Tag className={`rounded-[var(--radius-md)] ${variants[variant]} ${className}`}>{children}</Tag>;
}
