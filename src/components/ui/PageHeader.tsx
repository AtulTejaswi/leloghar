import type { ReactNode } from "react";

/** Every page uses the same header: eyebrow, title, optional line and actions. */
export function PageHeader({
  title,
  eyebrow,
  description,
  actions,
  crumbs,
  bordered = true,
  className = "",
  level = 1,
}: {
  title: string;
  eyebrow?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  crumbs?: ReactNode;
  /** Draws the bottom rule. Turn off when a page sits inside a layout that already has one. */
  bordered?: boolean;
  className?: string;
  /** Page headers are h1; a layout header can use h2 so each page keeps one h1. */
  level?: 1 | 2;
}) {
  const Heading = level === 2 ? "h2" : "h1";
  return (
    <header className={`flex flex-col gap-3 ${bordered ? "border-b border-line pb-5" : ""} ${className}`}>
      {crumbs ? <div>{crumbs}</div> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow ? (
            typeof eyebrow === "string" ? (
              <div className="text-caption font-semibold uppercase tracking-[0.16em] text-clay">{eyebrow}</div>
            ) : (
              <div>{eyebrow}</div>
            )
          ) : null}
          <Heading className="mt-1 text-title sm:text-4xl">{title}</Heading>
          {description ? <p className="mt-1.5 text-sm text-ink-soft">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

/** Vertical rhythm between page sections (24 / 40 / 64 px). */
export function Section({
  children,
  className = "",
  size = "md",
  as: Tag = "section",
}: {
  children: ReactNode;
  className?: string;
  size?: "sm" | "md" | "lg";
  as?: "section" | "div";
}) {
  const gap = size === "sm" ? "gap-section-sm" : size === "lg" ? "gap-section-lg" : "gap-section-md";
  return <Tag className={`flex flex-col ${gap} ${className}`}>{children}</Tag>;
}

/** Simple vertical stack using the small step of the spacing rhythm. */
export function Stack({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`flex flex-col gap-4 ${className}`}>{children}</div>;
}
