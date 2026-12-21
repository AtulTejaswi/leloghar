"use client";

import type { ChangeEvent } from "react";
import Link from "next/link";
import { Button, Checkbox, Icon, NumberInput, Select } from "@/components/ui";
import { site } from "@/config/site";

export type FilterValues = {
  type: "buy" | "rent";
  q: string;
  category: "RESIDENTIAL" | "COMMERCIAL" | "PLOT";
  localities: string[];
  minPrice: string;
  maxPrice: string;
  bedrooms: string[];
  propertyTypes: string[];
  furnishings: string[];
  areaMin: string;
  areaMax: string;
  areaUnit: string;
  areaType: string;
  ready: boolean;
  postedBy: string;
  withPhotos: boolean;
  withVideo: boolean;
  verifiedOnly: boolean;
  facings: string[];
  bathroomsMin: string;
  floorMin: string;
  floorMax: string;
  maxAge: string;
  possessionBy: string;
  amenities: string[];
  sort: string;
  view: string;
};

export type FilterOptions = {
  localities: { slug: string; name: string }[];
  propertyTypes: { slug: string; name: string; category: string }[];
  amenities: { slug: string; name: string; category: string }[];
};

const CATEGORY_OPTIONS = [
  { value: "RESIDENTIAL", label: "Residential" },
  { value: "COMMERCIAL", label: "Commercial" },
  { value: "PLOT", label: "Plot / land" },
];

const BHK_OPTIONS = [1, 2, 3, 4, 5].map((count) => ({
  value: String(count),
  label: count === 5 ? "5+ BHK" : `${count} BHK`,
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
  { value: "GUNTHA", label: "guntha" },
  { value: "ACRE", label: "acre" },
  { value: "HECTARE", label: "hectare" },
];

const AREA_TYPE_OPTIONS = [
  { value: "CARPET", label: "Carpet area" },
  { value: "BUILT_UP", label: "Built-up area" },
  { value: "SUPER_BUILT_UP", label: "Super built-up area" },
  { value: "PLOT", label: "Plot area" },
];

const FACING_OPTIONS = [
  { value: "EAST", label: "East" },
  { value: "WEST", label: "West" },
  { value: "NORTH", label: "North" },
  { value: "SOUTH", label: "South" },
  { value: "NORTH_EAST", label: "North-east" },
  { value: "NORTH_WEST", label: "North-west" },
  { value: "SOUTH_EAST", label: "South-east" },
  { value: "SOUTH_WEST", label: "South-west" },
];

const POSTED_BY_OPTIONS = [
  { value: "owner", label: "Owner" },
  { value: "agent", label: "Agent" },
];

const BATHROOM_OPTIONS = [1, 2, 3, 4].map((count) => ({
  value: String(count),
  label: count === 4 ? "4+ bathrooms" : `${count}+ bathrooms`,
}));

const bandClass =
  "inline-flex min-h-8 items-center rounded-full border px-3 text-[13px] transition-colors duration-[var(--duration-fast)]";

const summaryClass =
  "flex cursor-pointer list-none items-center justify-between text-sm font-medium text-ink [&::-webkit-details-marker]:hidden";

/**
 * The filter form. A plain GET form to /search. Checkboxes, selects and the
 * photo checkbox submit at once; number fields wait for the Apply button.
 * Works inside the desktop sidebar and the mobile Sheet.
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
  const isPlot = values.category === "PLOT";
  const isResidential = values.category === "RESIDENTIAL";
  const visibleTypes = options.propertyTypes.filter((type) => type.category === values.category);

  function autoSubmit(event: ChangeEvent<HTMLSelectElement | HTMLInputElement>) {
    const form = event.currentTarget.form;
    if (form) form.requestSubmit();
  }

  function onCategoryChange(event: ChangeEvent<HTMLSelectElement>) {
    const form = event.currentTarget.form;
    if (!form) return;
    // A property type or BHK from the old category must not travel with the new one.
    form
      .querySelectorAll<HTMLInputElement>(
        'input[name="propertyType"]:checked, input[name="bedrooms"]:checked, input[name="furnishing"]:checked',
      )
      .forEach((input) => {
        input.checked = false;
      });
    form.requestSubmit();
  }

  return (
    <form method="get" action="/search" className="flex flex-col gap-4">
      <input type="hidden" name="type" value={values.type} />
      {values.q ? <input type="hidden" name="q" value={values.q} /> : null}
      {values.sort ? <input type="hidden" name="sort" value={values.sort} /> : null}
      {values.view !== "list" ? <input type="hidden" name="view" value={values.view} /> : null}
      {values.withVideo ? <input type="hidden" name="withVideo" value="1" /> : null}

      <Select
        id={`${idPrefix}-category`}
        label="Looking for"
        name="category"
        defaultValue={values.category}
        options={CATEGORY_OPTIONS}
        onChange={onCategoryChange}
      />

      <details open className="group">
        <summary className={summaryClass}>
          Essentials
          <Icon name="chevron-down" size={16} className="text-ink-soft transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          <details className="rounded-sm border border-line-soft bg-page/60 px-3 py-2">
            <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
              <span>
                Localities
                {values.localities.length > 0 ? (
                  <span className="num ml-1.5 rounded-full bg-brand px-1.5 text-[12px] text-white">
                    {values.localities.length}
                  </span>
                ) : (
                  <span className="ml-1 text-ink-faint">· all {site.city}</span>
                )}
              </span>
              <Icon name="chevron-down" size={16} className="text-ink-soft" />
            </summary>
            <div className="mt-1 max-h-48 overflow-auto border-t border-line-soft pt-1">
              {options.localities.map((locality) => (
                <Checkbox
                  key={locality.slug}
                  id={`${idPrefix}-loc-${locality.slug}`}
                  name="locality"
                  value={locality.slug}
                  label={locality.name}
                  defaultChecked={values.localities.includes(locality.slug)}
                  onChange={autoSubmit}
                />
              ))}
            </div>
          </details>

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

          <details className="rounded-sm border border-line-soft bg-page/60 px-3 py-2">
            <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
              <span>Property type</span>
              <Icon name="chevron-down" size={16} className="text-ink-soft" />
            </summary>
            <div className="mt-1 border-t border-line-soft pt-1">
              {visibleTypes.map((type) => (
                <Checkbox
                  key={type.slug}
                  id={`${idPrefix}-type-${type.slug}`}
                  name="propertyType"
                  value={type.slug}
                  label={type.name}
                  defaultChecked={values.propertyTypes.includes(type.slug)}
                  onChange={autoSubmit}
                />
              ))}
            </div>
          </details>

          {isResidential ? (
            <details className="rounded-sm border border-line-soft bg-page/60 px-3 py-2">
              <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
                <span>BHK</span>
                <Icon name="chevron-down" size={16} className="text-ink-soft" />
              </summary>
              <div className="mt-1 border-t border-line-soft pt-1">
                {BHK_OPTIONS.map((option) => (
                  <Checkbox
                    key={option.value}
                    id={`${idPrefix}-bhk-${option.value}`}
                    name="bedrooms"
                    value={option.value}
                    label={option.label}
                    defaultChecked={values.bedrooms.includes(option.value)}
                    onChange={autoSubmit}
                  />
                ))}
              </div>
            </details>
          ) : null}
        </div>
      </details>

      <details open className="group border-t border-line-soft pt-4">
        <summary className={summaryClass}>
          More filters
          <Icon name="chevron-down" size={16} className="text-ink-soft transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          {!isPlot ? (
            <details className="rounded-sm border border-line-soft bg-page/60 px-3 py-2">
              <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
                <span>Furnishing</span>
                <Icon name="chevron-down" size={16} className="text-ink-soft" />
              </summary>
              <div className="mt-1 border-t border-line-soft pt-1">
                {FURNISHING_OPTIONS.map((option) => (
                  <Checkbox
                    key={option.value}
                    id={`${idPrefix}-furn-${option.value}`}
                    name="furnishing"
                    value={option.value}
                    label={option.label}
                    defaultChecked={values.furnishings.includes(option.value)}
                    onChange={autoSubmit}
                  />
                ))}
              </div>
            </details>
          ) : null}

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

          {!isPlot ? (
            <>
              <Select
                id={`${idPrefix}-posted`}
                label="Posted by"
                name="postedBy"
                defaultValue={values.postedBy}
                placeholder="Anyone"
                options={POSTED_BY_OPTIONS}
                onChange={autoSubmit}
              />
              <Select
                id={`${idPrefix}-facing`}
                label="Facing"
                name="facing"
                defaultValue={values.facings[0] ?? ""}
                placeholder="Any"
                options={FACING_OPTIONS}
                onChange={autoSubmit}
              />
              <Select
                id={`${idPrefix}-bathrooms`}
                label="Bathrooms"
                name="bathroomsMin"
                defaultValue={values.bathroomsMin}
                placeholder="Any"
                options={BATHROOM_OPTIONS}
                onChange={autoSubmit}
              />
              <div className="grid grid-cols-2 gap-2">
                <NumberInput
                  id={`${idPrefix}-floor-min`}
                  label="Floor min"
                  name="floorMin"
                  placeholder="Min"
                  preview={false}
                  defaultValue={values.floorMin}
                />
                <NumberInput
                  id={`${idPrefix}-floor-max`}
                  label="Floor max"
                  name="floorMax"
                  placeholder="Max"
                  preview={false}
                  defaultValue={values.floorMax}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <NumberInput
                  id={`${idPrefix}-age`}
                  label="Max age (years)"
                  name="maxAge"
                  placeholder="Any"
                  preview={false}
                  defaultValue={values.maxAge}
                />
                <NumberInput
                  id={`${idPrefix}-possession`}
                  label="Possession by (year)"
                  name="possessionBy"
                  placeholder="e.g. 2027"
                  preview={false}
                  defaultValue={values.possessionBy}
                />
              </div>
              <Checkbox
                id={`${idPrefix}-ready`}
                label={renting ? "Available now" : "Ready to move"}
                name="ready"
                value="1"
                defaultChecked={values.ready}
                onChange={autoSubmit}
              />
            </>
          ) : null}

          <Checkbox
            id={`${idPrefix}-photos`}
            label="Only homes with photos"
            name="withPhotos"
            value="1"
            defaultChecked={values.withPhotos}
            onChange={autoSubmit}
          />
          <Checkbox
            id={`${idPrefix}-verified`}
            label="Only physically verified listings"
            name="verifiedOnly"
            value="1"
            defaultChecked={values.verifiedOnly}
            onChange={autoSubmit}
          />

          {!isPlot ? (
            <details className="rounded-sm border border-line-soft bg-page/60 px-3 py-2">
              <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
                <span>
                  Amenities
                  {values.amenities.length > 0 ? (
                    <span className="num ml-1.5 rounded-full bg-brand px-1.5 text-[12px] text-white">
                      {values.amenities.length}
                    </span>
                  ) : null}
                </span>
                <Icon name="chevron-down" size={16} className="text-ink-soft" />
              </summary>
              <div className="mt-1 max-h-48 overflow-auto border-t border-line-soft pt-1">
                {options.amenities.map((amenity) => (
                  <Checkbox
                    key={amenity.slug}
                    id={`${idPrefix}-amenity-${amenity.slug}`}
                    name="amenity"
                    value={amenity.slug}
                    label={amenity.name}
                    defaultChecked={values.amenities.includes(amenity.slug)}
                    onChange={autoSubmit}
                  />
                ))}
              </div>
            </details>
          ) : null}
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
