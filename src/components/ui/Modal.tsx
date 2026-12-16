"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { IconButton } from "./Button";
import { Icon } from "./Icon";

/** Shared dialog behaviour: Esc closes, focus stays inside, focus returns, body scroll locks. */
function useDialog(open: boolean, onClose: () => void) {
  const panel = useRef<HTMLDivElement>(null);
  const previous = useRef<HTMLElement | null>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    previous.current = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    panel.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close.current();
      if (event.key !== "Tab") return;
      const focusable = panel.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable || focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous.current?.focus();
    };
  }, [open]);

  return panel;
}

function Frame({
  open,
  onClose,
  title,
  children,
  footer,
  sheet,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  sheet?: boolean;
}) {
  const panel = useDialog(open, onClose);
  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex bg-ink-deep/35 ${
        sheet ? "items-end justify-center sm:items-start sm:justify-center sm:p-4 sm:pt-16" : "items-start justify-center p-4 pt-16"
      }`}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        tabIndex={-1}
        className={`w-full max-w-md overflow-y-auto border border-line bg-surface shadow-[var(--shadow-lift)] outline-none ${
          sheet
            ? "max-h-[85vh] rounded-t-[var(--radius-lg)] sm:rounded-[var(--radius-lg)]"
            : "rounded-[var(--radius-lg)]"
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-3">
          <h2 id="dialog-title" className="text-heading">
            {title}
          </h2>
          <IconButton aria-label="Close dialog" variant="ghost" className="size-9 border-0" onClick={onClose}>
            <Icon name="close" size={16} />
          </IconButton>
        </div>
        <div className="px-5 py-4 text-sm text-ink">{children}</div>
        {footer ? <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div> : null}
      </div>
    </div>
  );
}

/** Centred dialog with warm paper and the lifted shadow. */
export function Modal(props: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return <Frame {...props} />;
}

/** Bottom sheet on a phone (used for filters and contact forms). */
export function Sheet(props: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return <Frame {...props} sheet />;
}
