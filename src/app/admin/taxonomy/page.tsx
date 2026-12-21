import type { Metadata } from "next";
import { requireAdmin } from "@/server/admin/require";
import { getTaxonomyData, listAmenities, listPropertyTypes } from "@/server/admin/queries";
import { Button, PageHeader } from "@/components/ui";
import {
  addAmenityAction,
  addCityAction,
  addLocalityAction,
  movePropertyTypeAction,
  toggleAmenityAction,
  toggleLocalityAction,
  updateLocalityAboutAction,
  updatePropertyTypeAction,
} from "@/app/admin/actions";

export const metadata: Metadata = { title: "Taxonomy" };

/** The controlled lists every form and filter reads (ADM-07). */
export default async function TaxonomyPage({ searchParams }: PageProps<"/admin/taxonomy">) {
  await requireAdmin();
  const params = await searchParams;
  const error = typeof params.err === "string" ? params.err : null;

  const [cities, amenities, propertyTypes] = await Promise.all([
    getTaxonomyData(),
    listAmenities(),
    listPropertyTypes(),
  ]);

  const inputClass = "h-9 rounded-sm border border-line bg-surface px-2 text-sm";

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <PageHeader bordered={false} title="Taxonomy" description="Localities and property types shown in search and post forms." />

      {error ? (
        <p role="alert" className="rounded-sm border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
      {params.ok ? (
        <p role="status" className="rounded-sm border border-success-border bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          Saved. The audit log has the entry.
        </p>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg">Cities</h2>
        <div className="rounded-md border border-line bg-surface p-3">
          <p className="text-sm text-ink">
            {cities.map((city) => `${city.name} (${city.localities.length})`).join(" · ") || "No cities yet."}
          </p>
          <form action={addCityAction} className="mt-3 flex flex-wrap items-end gap-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="city-name" className="text-[13px] text-ink-soft">
                New city
              </label>
              <input id="city-name" name="name" required minLength={2} className={inputClass} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="city-state" className="text-[13px] text-ink-soft">
                State
              </label>
              <input id="city-state" name="state" required minLength={2} className={inputClass} />
            </div>
            <Button type="submit" size="sm" variant="secondary">
              Add city
            </Button>
          </form>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg">Localities</h2>
        {cities.map((city) => (
          <div key={city.id} className="rounded-md border border-line bg-surface p-3">
            <p className="text-sm font-medium text-ink">
              {city.name} <span className="text-ink-faint">({city.localities.length})</span>
            </p>

            <form action={addLocalityAction} className="mt-2 flex flex-wrap items-end gap-2">
              <input type="hidden" name="cityId" value={city.id} />
              <div className="flex flex-col gap-1">
                <label htmlFor={`locality-${city.id}`} className="text-[13px] text-ink-soft">
                  New locality
                </label>
                <input id={`locality-${city.id}`} name="name" required minLength={2} className={inputClass} />
              </div>
              <Button type="submit" size="sm" variant="secondary">
                Add
              </Button>
            </form>

            <ul className="mt-3 flex flex-wrap gap-2">
              {city.localities.map((locality) => (
                <li key={locality.id}>
                  <form action={toggleLocalityAction} className="flex items-center gap-1">
                    <input type="hidden" name="id" value={locality.id} />
                    <span
                      className={`rounded-sm border px-2 py-0.5 text-[13px] ${
                        locality.isActive ? "border-line bg-page text-ink" : "border-line bg-line-soft text-ink-faint line-through"
                      }`}
                    >
                      {locality.name}
                    </span>
                    <button type="submit" className="text-[12px] text-ink-soft hover:text-brand">
                      {locality.isActive ? "hide" : "show"}
                    </button>
                  </form>
                </li>
              ))}
            </ul>

            {city.localities.length > 0 ? (
              <details className="mt-3">
                <summary className="cursor-pointer text-sm text-brand">Locality page descriptions</summary>
                <div className="mt-2 flex flex-col gap-3">
                  {city.localities.map((locality) => (
                    <form key={locality.id} action={updateLocalityAboutAction} className="flex flex-col gap-1">
                      <input type="hidden" name="id" value={locality.id} />
                      <label htmlFor={`about-${locality.id}`} className="text-[13px] text-ink-soft">
                        {locality.name} — shown on the locality landing page
                      </label>
                      <textarea
                        id={`about-${locality.id}`}
                        name="about"
                        rows={3}
                        maxLength={2000}
                        defaultValue={locality.about ?? ""}
                        className="rounded-sm border border-line bg-surface px-2 py-1 text-sm"
                      />
                      <Button type="submit" size="sm" variant="secondary" className="self-start">
                        Save description
                      </Button>
                    </form>
                  ))}
                </div>
              </details>
            ) : null}
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg">Amenities</h2>
        <form action={addAmenityAction} className="flex flex-wrap items-end gap-2 rounded-md border border-line bg-surface p-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="amenity-name" className="text-[13px] text-ink-soft">
              New amenity
            </label>
            <input id="amenity-name" name="name" required minLength={2} className={inputClass} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="amenity-category" className="text-[13px] text-ink-soft">
              Category
            </label>
            <input id="amenity-category" name="category" className={inputClass} placeholder="building" />
          </div>
          <Button type="submit" size="sm" variant="secondary">
            Add
          </Button>
        </form>

        <ul className="flex flex-wrap gap-2 rounded-md border border-line bg-surface p-3">
          {amenities.map((amenity) => (
            <li key={amenity.id}>
              <form action={toggleAmenityAction} className="flex items-center gap-1">
                <input type="hidden" name="id" value={amenity.id} />
                <span
                  className={`rounded-sm border px-2 py-0.5 text-[13px] ${
                    amenity.isActive ? "border-line bg-page text-ink" : "border-line bg-line-soft text-ink-faint line-through"
                  }`}
                >
                  {amenity.name}
                </span>
                <button type="submit" className="text-[12px] text-ink-soft hover:text-brand">
                  {amenity.isActive ? "hide" : "show"}
                </button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg">Property types</h2>
        <ul className="divide-y divide-line rounded-md border border-line bg-surface">
          {propertyTypes.map((type) => (
            <li key={type.id} className="flex flex-wrap items-end gap-2 p-3">
              <form action={updatePropertyTypeAction} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="id" value={type.id} />
                <div className="flex flex-col gap-1">
                  <label htmlFor={`type-${type.id}`} className="text-[13px] text-ink-soft">
                    {type.slug} {type.residential ? "" : "(commercial, after launch)"}
                  </label>
                  <input id={`type-${type.id}`} name="name" defaultValue={type.name} required className={inputClass} />
                </div>
                <Button type="submit" size="sm" variant="secondary">
                  Rename
                </Button>
              </form>

              <form action={movePropertyTypeAction} className="flex items-end gap-2">
                <input type="hidden" name="id" value={type.id} />
                <Button
                  type="submit"
                  size="sm"
                  variant="secondary"
                  name="direction"
                  value="up"
                  aria-label={`Move ${type.name} up`}
                >
                  Up
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  variant="secondary"
                  name="direction"
                  value="down"
                  aria-label={`Move ${type.name} down`}
                >
                  Down
                </Button>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
