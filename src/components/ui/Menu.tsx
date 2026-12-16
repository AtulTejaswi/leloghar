"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "./Icon";
import { logoutAction } from "@/app/actions/auth";

export type MenuItem = { label: string; href?: string; onSelect?: () => void; danger?: boolean };

/**
 * Dropdown menu for the user menu and row actions. Keyboard: Enter/Space opens,
 * arrows move, Esc closes and returns focus to the trigger, outside click closes.
 */
export function Menu({
  trigger,
  items,
  align = "right",
  label,
  logout = false,
}: {
  trigger: React.ReactNode;
  items: MenuItem[];
  align?: "left" | "right";
  label: string;
  /** Adds a Log out item that posts the logout action. */
  logout?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent | PointerEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const links = Array.from(menu.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []);
        if (links.length === 0) return;
        const current = links.indexOf(document.activeElement as HTMLElement);
        const step = event.key === "ArrowDown" ? 1 : -1;
        const next = (current + step + links.length) % links.length;
        links[next]?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    menu.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const itemClass =
    "flex min-h-11 w-full items-center gap-2 rounded-[var(--radius-sm)] px-3 text-left text-sm text-ink hover:bg-brand-soft";

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-sm text-ink transition-colors duration-[var(--duration-fast)] hover:border-brand"
      >
        {trigger}
        <Icon name="chevron-down" size={16} className="text-ink-soft" />
      </button>

      {open ? (
        <div
          ref={menu}
          role="menu"
          aria-label={label}
          className={`absolute z-40 mt-1 min-w-48 rounded-[var(--radius-md)] border border-line bg-surface p-1.5 shadow-[var(--shadow-lift)] ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {items.map((item) =>
            item.href ? (
              <Link
                key={item.label}
                href={item.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className={`${itemClass} ${item.danger ? "text-danger" : ""}`}
              >
                {item.label}
              </Link>
            ) : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  item.onSelect?.();
                }}
                className={`${itemClass} ${item.danger ? "text-danger" : ""}`}
              >
                {item.label}
              </button>
            ),
          )}
          {logout ? (
            <form action={logoutAction} className="mt-1 border-t border-line pt-1">
              <button type="submit" role="menuitem" className={`${itemClass} text-ink-soft`}>
                Log out
              </button>
            </form>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
