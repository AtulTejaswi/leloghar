"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Button, Icon, SegmentedControl, Select } from "@/components/ui";

export type LocalityOption = { slug: string; name: string };

type Deal = "buy" | "rent";

/** Quick budget bands for the two deal types. Values become minPrice / maxPrice. */
const BUDGETS: Record<Deal, { label: string; min?: number; max?: number }[]> = {
  buy: [
    { label: "Any budget" },
    { label: "Under ₹50 L", max: 5_000_000 },
    { label: "₹50 L – ₹1 Cr", min: 5_000_000, max: 10_000_000 },
    { label: "₹1 – 2 Cr", min: 10_000_000, max: 20_000_000 },
    { label: "₹2 Cr +", min: 20_000_000 },
  ],
  rent: [
    { label: "Any budget" },
    { label: "Under ₹15,000", max: 15_000 },
    { label: "₹15,000 – 30,000", min: 15_000, max: 30_000 },
    { label: "₹30,000 – 50,000", min: 30_000, max: 50_000 },
    { label: "₹50,000 +", min: 50_000 },
  ],
};

const BHK_OPTIONS = [1, 2, 3, 4, 5].map((count) => ({
  value: String(count),
  label: count === 5 ? "5+" : `${count}+`,
}));

/**
 * Home search: Buy/Rent control, locality type-ahead, budget and BHK quick
 * selects, one Search button. A plain GET form to /search.
 */
export function SearchBlock({ localities }: { localities: LocalityOption[] }) {
  const listId = useId();
  const root = useRef<HTMLDivElement>(null);

  const [deal, setDeal] = useState<Deal>("buy");
  const [budget, setBudget] = useState(0);
  const [text, setText] = useState("");
  const [slug, setSlug] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const matches = useMemo(() => {
    const query = text.trim().toLowerCase();
    return localities.filter((locality) => !query || locality.name.toLowerCase().includes(query)).slice(0, 8);
  }, [localities, text]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  function choose(locality: LocalityOption) {
    setText(locality.name);
    setSlug(locality.slug);
    setOpen(false);
    setActive(-1);
  }

  function onTextChange(value: string) {
    setText(value);
    // A typed full name counts even if the visitor never picks from the list.
    const exact = localities.find((locality) => locality.name.toLowerCase() === value.trim().toLowerCase());
    setSlug(exact?.slug ?? "");
    setOpen(true);
    setActive(-1);
  }

  const band = BUDGETS[deal][budget] ?? BUDGETS[deal][0];
  const activeOption = open && active >= 0 ? matches[active] : undefined;

  return (
    <form
      action="/search"
      method="get"
      className="flex w-full flex-col gap-3 rounded-[var(--radius-md)] border border-line bg-surface p-4 shadow-[var(--shadow-card)] lg:flex-row lg:items-end"
    >
      <div className="flex shrink-0 flex-col gap-1.5">
        <span className="text-small font-medium text-ink">Buy or rent</span>
        <SegmentedControl
          label="Buy or rent"
          name="type"
          defaultValue="buy"
          options={[
            { value: "buy", label: "Buy" },
            { value: "rent", label: "Rent" },
          ]}
          onChange={(event) => {
            const value = event.target.value as Deal;
            if (value !== deal) {
              setDeal(value);
              setBudget(0);
            }
          }}
        />
      </div>

      <div ref={root} className="relative flex min-w-0 flex-1 flex-col gap-1.5">
        <label htmlFor="home-locality" className="text-small font-medium text-ink">
          Locality
        </label>
        <input
          id="home-locality"
          type="text"
          role="combobox"
          autoComplete="off"
          placeholder="Start typing, for example Baner"
          value={text}
          onChange={(event) => onTextChange(event.target.value)}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setOpen(true);
              setActive((current) => (matches.length === 0 ? -1 : (current + 1) % matches.length));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((current) => (matches.length === 0 ? -1 : (current - 1 + matches.length) % matches.length));
            } else if (event.key === "Enter" && activeOption) {
              event.preventDefault();
              choose(activeOption);
            } else if (event.key === "Escape") {
              setOpen(false);
            }
          }}
          aria-expanded={open && matches.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeOption ? `${listId}-${activeOption.slug}` : undefined}
          className="h-11 w-full rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-[15px] text-ink transition-colors duration-[var(--duration-fast)] placeholder:text-ink-faint focus:border-brand"
        />
        <input type="hidden" name="locality" value={slug} />

        {open && matches.length > 0 ? (
          <ul
            id={listId}
            role="listbox"
            aria-label="Localities"
            className="absolute top-full left-0 z-20 mt-1 w-full overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface py-1 shadow-[var(--shadow-lift)]"
          >
            {matches.map((locality, index) => (
              <li
                key={locality.slug}
                id={`${listId}-${locality.slug}`}
                role="option"
                aria-selected={index === active}
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(locality);
                }}
                onMouseEnter={() => setActive(index)}
                className={`cursor-pointer px-3 py-2 text-sm ${
                  index === active ? "bg-brand-soft text-brand-dark" : "text-ink"
                }`}
              >
                {locality.name}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="lg:w-44">
        <Select
          label="Budget"
          value={String(budget)}
          onChange={(event) => setBudget(Number(event.target.value))}
          options={BUDGETS[deal].map((option, index) => ({ value: String(index), label: option.label }))}
        />
        {band.min !== undefined ? <input type="hidden" name="minPrice" value={band.min} /> : null}
        {band.max !== undefined ? <input type="hidden" name="maxPrice" value={band.max} /> : null}
      </div>

      <div className="lg:w-28">
        <Select label="BHK" name="bedrooms" placeholder="Any" options={BHK_OPTIONS} />
      </div>

      <Button type="submit" className="w-full shrink-0 lg:w-32">
        <Icon name="search" size={16} />
        Search
      </Button>
    </form>
  );
}
