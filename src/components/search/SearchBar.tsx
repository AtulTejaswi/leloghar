"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Button, Icon } from "@/components/ui";

type Suggestion = { type: "locality" | "society"; label: string; href: string; hint?: string };

/**
 * Search page keyword box with live suggestions for localities and societies.
 * Plain GET form to /search; existing filters travel as hidden fields.
 */
export function SearchBar({
  type,
  defaultQuery,
  preserved,
}: {
  type: "buy" | "rent";
  defaultQuery: string;
  preserved: [string, string][];
}) {
  const root = useRef<HTMLFormElement>(null);
  const [text, setText] = useState(defaultQuery);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);

  const preservedKey = useMemo(() => JSON.stringify(preserved), [preserved]);

  useEffect(() => {
    const q = text.trim();
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search/suggest?q=${encodeURIComponent(q)}&type=${type}`, {
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data = (await response.json()) as { suggestions?: Suggestion[] };
        setItems(data.suggestions ?? []);
      } catch {
        // Aborted or offline: suggestions simply stay hidden.
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text, type]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  const showSuggestions = open && text.trim().length >= 2 && items.length > 0;

  return (
    <form ref={root} action="/search" method="get" className="flex w-full flex-col gap-2 sm:flex-row sm:items-end">
      <input type="hidden" name="type" value={type} />
      {preserved.map(([key, value]) => (
        <input key={`${key}-${preservedKey}`} type="hidden" name={key} value={value} />
      ))}
      <div className="relative min-w-0 flex-1">
        <label htmlFor="search-keyword" className="text-small font-medium text-ink">
          Keyword, locality or society
        </label>
        <div className="relative">
          <Icon
            name="search"
            size={16}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint"
          />
          <input
            id="search-keyword"
            name="q"
            type="search"
            role="combobox"
            aria-autocomplete="list"
            aria-controls="search-suggestions"
            autoComplete="off"
            placeholder="For example Baner 2 BHK or a society name"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            aria-expanded={showSuggestions}
            className="h-11 w-full rounded-[var(--radius-sm)] border border-line bg-surface pr-3 pl-9 text-[15px] text-ink transition-colors duration-[var(--duration-fast)] placeholder:text-ink-faint focus:border-brand"
          />
        </div>
        {showSuggestions ? (
          <ul
            id="search-suggestions"
            role="listbox"
            aria-label="Search suggestions"
            className="absolute top-full left-0 z-30 mt-1 w-full overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface py-1 shadow-[var(--shadow-lift)]"
          >
            {items.map((item) => (
              <li key={`${item.type}-${item.href}`} role="option" aria-selected={false}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-sm text-ink hover:bg-brand-soft hover:text-brand-dark"
                >
                  <span className="truncate">{item.label}</span>
                  <span className="text-[11px] uppercase tracking-[0.12em] text-ink-faint">
                    {item.type === "locality" ? "Locality" : "Society"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <Button type="submit" className="shrink-0 sm:w-28">
        <Icon name="search" size={16} />
        Search
      </Button>
    </form>
  );
}
