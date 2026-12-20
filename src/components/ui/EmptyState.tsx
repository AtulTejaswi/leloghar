import type { ReactNode } from "react";

export function EmptyState({
  title,
  description,
  action,
  secondaryAction,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  secondaryAction?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="empty-surface rounded-[var(--radius-md)] border border-dashed border-line bg-surface/70 px-5 py-8">
      {icon ? <div className="mb-2 text-ink-faint">{icon}</div> : null}
      <p className="font-display text-title text-ink">{title}</p>
      {description ? <p className="mt-1 max-w-md text-sm text-ink-soft">{description}</p> : null}
      {action || secondaryAction ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}
