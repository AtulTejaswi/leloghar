"use client";

import type { ChangeEvent } from "react";
import Link from "next/link";
import { Button, Checkbox, Icon, NumberInput, Select } from "@/components/ui";
import { site } from "@/config/site";

export type FilterValues = {
  type: "buy" | "rent";
  locality: string;
  minPrice: string;
  maxPrice: string;
  bedrooms: string;
  propertyType: string;
  furnishing: string;
  areaMin: string;
  areaMax: string;
  areaUnit: string;
  areaType: string;
  ready: boolean;
  postedBy: string;
  sort: string;
  view: string;
};

export type FilterOptions = { localities: { slug: string; name: string }[]; propertyTypes: { slug: string; name: string }[] };

const BHK_OPTIONS = [1, 2, 3, 4, 5].map((count) => ({
  value: String(count),
  label: count === 5 ? "5+" : `${count}+`,
}));

const FURNISHING_OPTIONS = [
  { value: "UNFURNISHED", label: "Unfurnished" },
  { value: "SEMI_FURNISHED", label: "Semi-furnished" },
  { value: "FURNISHED", label: "Furnished" },
];

const AREA_UNIT_OPTIONS = [
  { value: "SQ_FT", label: "sq ft" },
  { value: "SQ_M", label: "sq m" },
  { value: "SQ_YD", label: "sq yd" },
];

const AREA_TYPE_OPTIONS = [
  { value: "CARPET", label: "Carpet area" },
  { value: "BUILT_UP", label: "Built-up area" },
  { value: "SUPER_BUILT_UP", label: "Super built-up area" },
  { value: "PLOT", label: "Plot area" },
];

const POSTED_BY_OPTIONS = [
  { value: "owner", label: "Owner" },
  { value: "agent", label: "Agent" },
];

const bandClass =
  "inline-flex min-h-8 items-center rounded-full border px-3 text-[13px] transition-colors duration-[var(--duration-fast)]";

const summaryClass =
  "flex cursor-pointer list-none items-center justify-between text-sm font-medium text-ink [&::-webkit-details-marker]:hidden";

/**
 * The filter form. A plain GET form to /search. Selects and the checkbox submit
 * at once; number fields wait for the Apply button. Works inside the desktop
 * sidebar and the mobile Sheet.
 */
export function SearchFilters({
  idPrefix,
  values,
  options,
  budgetBands,
  clearHref,
  hasFilters,
}: {
  idPrefix: string;
  values: FilterValues;
  options: FilterOptions;
  budgetBands: { label: string; href: string; active: boolean }[];
  clearHref: string;
  hasFilters: boolean;
}) {
  const renting = values.type === "rent";

  function autoSubmit(event: ChangeEvent<HTMLSelectElement | HTMLInputElement>) {
    const form = event.currentTarget.form;
    if (form) form.requestSubmit();
  }

  return (
    <form method="get" action="/search" className="flex flex-col gap-4">
      <input type="hidden" name="type" value={values.type} />
      {values.sort !== "newest" ? <input type="hidden" name="sort" value={values.sort} /> : null}
      {values.view === "grid" ? <input type="hidden" name="view" value="grid" /> : null}

      <details open className="group">
        <summary className={summaryClass}>
          Essentials
          <Icon name="chevron-down" size={16} className="text-ink-soft transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          <Select
            id={`${idPrefix}-locality`}
            label="Locality"
            name="locality"
            defaultValue={values.locality}
            placeholder={`All of ${site.city}`}
            options={options.localities.map((locality) => ({ value: locality.slug, label: locality.name }))}
            onChange={autoSubmit}
          />

          <div className="flex flex-col gap-1.5">
            <div className="grid grid-cols-2 gap-2">
              <NumberInput
                id={`${idPrefix}-min`}
                label="Budget min"
                name="minPrice"
                prefix="₹"
                placeholder="Min"
                defaultValue={values.minPrice}
              />
              <NumberInput
                id={`${idPrefix}-max`}
                label="Budget max"
                name="maxPrice"
                prefix="₹"
                placeholder="Max"
                defaultValue={values.maxPrice}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {budgetBands.map((band) => (
                <Link
                  key={band.label}
                  href={band.href}
                  aria-current={band.active ? "true" : undefined}
                  className={`${bandClass} ${
                    band.active
                      ? "border-brand bg-brand-soft text-brand-dark"
                      : "border-line bg-surface text-ink-soft hover:border-brand hover:text-ink"
                  }`}
                >
                  {band.label}
                </Link>
              ))}
            </div>
          </div>

          <Select
            id={`${idPrefix}-bedrooms`}
            label="BHK"
            name="bedrooms"
            defaultValue={values.bedrooms}
            placeholder="Any"
            options={BHK_OPTIONS}
            onChange={autoSubmit}
          />
          <Select
            id={`${idPrefix}-type`}
            label="Property type"
            name="propertyType"
            defaultValue={values.propertyType}
            placeholder="Any"
            options={options.propertyTypes.map((type) => ({ value: type.slug, label: type.name }))}
            onChange={autoSubmit}
          />
        </div>
      </details>

      <details open className="group border-t border-line-soft pt-4">
        <summary className={summaryClass}>
          More filters
          <Icon name="chevron-down" size={16} className="text-ink-soft transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          <Select
            id={`${idPrefix}-furnishing`}
            label="Furnishing"
            name="furnishing"
            defaultValue={values.furnishing}
            placeholder="Any"
            options={FURNISHING_OPTIONS}
            onChange={autoSubmit}
          />

          <div className="grid grid-cols-2 gap-2">
            <NumberInput
              id={`${idPrefix}-area-min`}
              label="Area min"
              name="areaMin"
              placeholder="Min"
              preview={false}
              defaultValue={values.areaMin}
            />
            <NumberInput
              id={`${idPrefix}-area-max`}
              label="Area max"
              name="areaMax"
              placeholder="Max"
              preview={false}
              defaultValue={values.areaMax}
            />
          </div>
          <Select
            id={`${idPrefix}-unit`}
            label="Area unit"
            name="areaUnit"
            defaultValue={values.areaUnit}
            options={AREA_UNIT_OPTIONS}
            onChange={autoSubmit}
          />
          <Select
            id={`${idPrefix}-area-type`}
            label="Area type"
            name="areaType"
            defaultValue={values.areaType}
            placeholder="Any"
            options={AREA_TYPE_OPTIONS}
            onChange={autoSubmit}
          />
          <Checkbox
            id={`${idPrefix}-ready`}
            label={renting ? "Available now" : "Ready to move"}
            name="ready"
            value="1"
            defaultChecked={values.ready}
            onChange={autoSubmit}
          />
          <Select
            id={`${idPrefix}-posted`}
            label="Posted by"
            name="postedBy"
            defaultValue={values.postedBy}
            placeholder="Anyone"
            options={POSTED_BY_OPTIONS}
            onChange={autoSubmit}
          />
        </div>
      </details>

      <div className="flex items-center gap-3 border-t border-line-soft pt-4">
        <Button type="submit" className="flex-1">
          Apply filters
        </Button>
        {hasFilters ? (
          <Link href={clearHref} className="text-sm text-brand hover:underline">
            Clear all
          </Link>
        ) : null}
      </div>
    </form>
  );
}
