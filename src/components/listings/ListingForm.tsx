"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ListingStatus } from "@prisma/client";
import { Check, Eye } from "lucide-react";
import { Badge, Button, Checkbox, Input, Select } from "@/components/ui";
import { PhotoUploader, type UploadedPhoto } from "@/components/listings/PhotoUploader";
import { saveListingAction, submitListingAction, type ListingFormState } from "@/app/actions/listings";
import { statusLabel, statusTone } from "@/server/listings/labels";

type Option = { id: string; name: string };

export type ListingFormListing = {
  id: string;
  status: ListingStatus;
  transactionType: "BUY" | "RENT" | null;
  propertyTypeId: string | null;
  localityId: string | null;
  society: string;
  title: string;
  description: string;
  price: string;
  pricePeriod: string;
  deposit: string;
  maintenance: string;
  maintenanceIncluded: boolean;
  negotiable: boolean;
  areaValue: string;
  areaType: string;
  areaUnit: string;
  bedrooms: string;
  bathrooms: string;
  balconies: string;
  floor: string;
  totalFloors: string;
  furnishing: string;
  possessionStatus: string;
  availableFrom: string;
  ageYears: string;
  facing: string;
  amenityIds: string[];
  photos: UploadedPhoto[];
};

const STEPS = ["Basics", "Location", "Details", "Photos", "Description", "Review"] as const;

const STEP_HINTS = [
  "What you are listing, and what kind of home it is.",
  "Where it is. Buyers see the locality, never your flat number.",
  "The numbers a visitor asks about first.",
  "Photos. The first one becomes the cover.",
  "A title and a plain description in your own words.",
  "Check the list, then send it to the review team.",
];

const areaTypeOptions = [
  { value: "CARPET", label: "Carpet area" },
  { value: "BUILT_UP", label: "Built-up area" },
  { value: "SUPER_BUILT_UP", label: "Super built-up area" },
  { value: "PLOT", label: "Plot area" },
];

const areaUnitOptions = [
  { value: "SQ_FT", label: "sq ft" },
  { value: "SQ_M", label: "sq m" },
  { value: "SQ_YD", label: "sq yd" },
];

const furnishingOptions = [
  { value: "UNFURNISHED", label: "Unfurnished" },
  { value: "SEMI_FURNISHED", label: "Semi-furnished" },
  { value: "FURNISHED", label: "Furnished" },
];

const facingOptions = [
  { value: "EAST", label: "East" },
  { value: "WEST", label: "West" },
  { value: "NORTH", label: "North" },
  { value: "SOUTH", label: "South" },
  { value: "NORTH_EAST", label: "North-east" },
  { value: "NORTH_WEST", label: "North-west" },
  { value: "SOUTH_EAST", label: "South-east" },
  { value: "SOUTH_WEST", label: "South-west" },
];

const possessionOptions = [
  { value: "READY", label: "Ready to move" },
  { value: "UNDER_CONSTRUCTION", label: "Under construction" },
];

export function ListingForm({
  listing,
  propertyTypes,
  localities,
  cityName,
  amenities,
  initialProblems,
}: {
  listing: ListingFormListing;
  propertyTypes: Option[];
  localities: Option[];
  cityName: string;
  amenities: { id: string; name: string; category: string }[];
  initialProblems: string[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const router = useRouter();

  const [step, setStep] = useState(0);
  const [transactionType, setTransactionType] = useState(listing.transactionType ?? "BUY");
  const [propertyTypeId, setPropertyTypeId] = useState(
    listing.propertyTypeId ?? propertyTypes[0]?.id ?? "",
  );
  const [save, setSave] = useState<{
    status: "idle" | "saving" | "saved" | "error";
    at?: number;
    error?: string;
    fieldErrors?: Record<string, string>;
    problems?: string[];
  }>({ status: "idle", problems: initialProblems });

  const [submitState, submitFormAction, submitPending] = useActionState(submitListingAction, {} as ListingFormState);

  const isPlot = propertyTypes.find((type) => type.id === propertyTypeId)?.name.toLowerCase().includes("plot") ?? false;
  const locked = !["DRAFT", "NEEDS_CHANGES", "PUBLISHED", "PAUSED"].includes(listing.status);

  const saveNow = useCallback(async () => {
    if (!formRef.current || locked) return;
    setSave((current) => ({ ...current, status: "saving" }));
    const result = await saveListingAction({}, new FormData(formRef.current));
    if (result.error) {
      setSave({ status: "error", error: result.error });
      return;
    }
    if (result.fieldErrors) {
      setSave({ status: "error", fieldErrors: result.fieldErrors, error: "Some fields need a fix." });
      return;
    }
    setSave({ status: "saved", at: result.savedAt, problems: result.problems ?? [] });
    // A material edit moves a live listing back to review. Refresh so the badge and
    // the read-only state match the database.
    if (result.status && result.status !== listing.status) router.refresh();
  }, [locked, listing.status, router]);

  /** Debounced autosave: wait 1.5 seconds after the last change. */
  const scheduleSave = useCallback(() => {
    if (locked) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void saveNow(), 1500);
  }, [locked, saveNow]);

  // Save when the browser tab is hidden, so a closed tab does not lose work.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void saveNow();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      clearTimeout(timer.current);
    };
  }, [saveNow]);

  function go(next: number) {
    setStep(next);
    void saveNow();
  }

  async function submitForReview() {
    await saveNow();
    const target = document.getElementById(`submit-${listing.id}`) as HTMLFormElement | null;
    target?.requestSubmit();
  }

  const problems = save.problems ?? initialProblems;
  const amenityGroups = Array.from(new Set(amenities.map((amenity) => amenity.category)));
  const saveLabel = locked
    ? "Read-only in this state"
    : save.status === "saving"
      ? "Saving…"
      : save.status === "saved"
        ? "Draft saved"
        : save.status === "error"
          ? "Not saved"
          : "Changes save as you type";

  return (
    <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
        <div className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-line bg-surface p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone[listing.status]}>{statusLabel[listing.status]}</Badge>
          </div>
          <p className="flex items-center gap-2 text-[13px] text-ink-soft" aria-live="polite">
            <span
              aria-hidden
              className={`size-1.5 rounded-full ${
                save.status === "saving"
                  ? "animate-pulse bg-accent"
                  : save.status === "error"
                    ? "bg-danger"
                    : save.status === "saved"
                      ? "bg-brand"
                      : "bg-ink-faint"
              }`}
            />
            {saveLabel}
          </p>
          <Link
            href={`/dashboard/listings/${listing.id}/preview`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"
          >
            <Eye className="size-4" aria-hidden strokeWidth={1.75} />
            Preview as a visitor
          </Link>
        </div>

        <nav aria-label="Form steps" className="rounded-[var(--radius-md)] border border-line bg-surface p-2">
          <ol className="flex flex-wrap gap-1 lg:flex-col">
            {STEPS.map((label, index) => {
              const current = index === step;
              const done = index < step;
              return (
                <li key={label} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => go(index)}
                    aria-current={current ? "step" : undefined}
                    className={`flex w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-sm transition-colors ${
                      current
                        ? "bg-brand-soft font-medium text-brand-dark"
                        : "text-ink-soft hover:bg-line-soft hover:text-ink"
                    }`}
                  >
                    <span
                      className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-[12px] num ${
                        current
                          ? "border-brand bg-brand text-white"
                          : done
                            ? "border-brand/40 bg-brand-soft text-brand"
                            : "border-line text-ink-faint"
                      }`}
                    >
                      {done ? <Check className="size-3.5" aria-hidden strokeWidth={2.5} /> : index + 1}
                    </span>
                    <span className="truncate">{label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-col gap-4">
        {save.error ? (
          <p
            role="alert"
            className="rounded-[var(--radius-sm)] border border-danger/40 bg-[#fdeceb] px-3 py-2.5 text-sm text-danger"
          >
            {save.error}
          </p>
        ) : null}

        <form
          ref={formRef}
          onInput={scheduleSave}
          onChange={scheduleSave}
          onSubmit={(event) => event.preventDefault()}
          className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface shadow-[var(--shadow-card)]"
          noValidate
        >
          <input type="hidden" name="listingId" value={listing.id} />

          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-4 py-3.5 sm:px-5">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.16em] text-clay uppercase">
                Step {step + 1} of {STEPS.length}
              </p>
              <h2 className="mt-0.5 text-xl">{STEPS[step]}</h2>
            </div>
            <p className="max-w-xs text-[13px] text-ink-soft">{STEP_HINTS[step]}</p>
          </div>

          <fieldset disabled={locked} className="flex flex-col border-0 p-0">
            <div className="flex flex-col gap-5 px-4 py-5 sm:px-5">
              {/* Step 1 */}
              <div hidden={step !== 0} className="flex flex-col gap-4">
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-1 text-sm font-medium text-ink">Selling or renting out?</legend>
                  <div className="flex gap-6">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name="transactionType"
                        value="BUY"
                        checked={transactionType === "BUY"}
                        onChange={() => setTransactionType("BUY")}
                        className="accent-brand"
                      />
                      Sell
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name="transactionType"
                        value="RENT"
                        checked={transactionType === "RENT"}
                        onChange={() => setTransactionType("RENT")}
                        className="accent-brand"
                      />
                      Rent out
                    </label>
                  </div>
                </fieldset>

                <Select
                  label="Property type"
                  name="propertyTypeId"
                  value={propertyTypeId}
                  onChange={(event) => setPropertyTypeId(event.target.value)}
                  options={propertyTypes.map((type) => ({ value: type.id, label: type.name }))}
                  error={save.fieldErrors?.propertyTypeId}
                />
                <p className="text-[13px] text-ink-soft">
                  Commercial types like office and shop arrive later. Post residential properties for now.
                </p>
              </div>

              {/* Step 2 */}
              <div hidden={step !== 1} className="flex flex-col gap-4">
                <div className="text-sm">
                  <p className="font-medium text-ink">City</p>
                  <p className="text-ink-soft">{cityName}</p>
                </div>
                <Select
                  label="Locality"
                  name="localityId"
                  defaultValue={listing.localityId ?? ""}
                  placeholder="Choose a locality"
                  options={localities.map((locality) => ({ value: locality.id, label: locality.name }))}
                  error={save.fieldErrors?.localityId}
                />
                <Input
                  label="Society or project (optional)"
                  name="society"
                  defaultValue={listing.society}
                  maxLength={120}
                  error={save.fieldErrors?.society}
                />
                <p className="text-[13px] text-ink-soft">
                  Buyers see the locality, not your flat number. The exact address stays private.
                </p>
              </div>

              {/* Step 3 */}
              <div hidden={step !== 2} className="flex flex-col gap-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label={transactionType === "RENT" ? "Rent (₹)" : "Price (₹)"}
                    name="price"
                    type="number"
                    min={0}
                    step={1}
                    defaultValue={listing.price}
                    error={save.fieldErrors?.price}
                  />
                  {transactionType === "RENT" ? (
                    <Select
                      label="Rent period"
                      name="pricePeriod"
                      defaultValue={listing.pricePeriod || "MONTH"}
                      options={[
                        { value: "MONTH", label: "Per month" },
                        { value: "YEAR", label: "Per year" },
                      ]}
                      error={save.fieldErrors?.pricePeriod}
                    />
                  ) : null}
                </div>

                {transactionType === "RENT" ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input label="Deposit (₹)" name="deposit" type="number" min={0} defaultValue={listing.deposit} />
                    <Input
                      label="Maintenance (₹ per month)"
                      name="maintenance"
                      type="number"
                      min={0}
                      defaultValue={listing.maintenance}
                    />
                    <Checkbox label="Maintenance included in rent" name="maintenanceIncluded" defaultChecked={listing.maintenanceIncluded} />
                  </div>
                ) : null}

                <Checkbox label="Price is negotiable" name="negotiable" defaultChecked={listing.negotiable} />

                <div className="grid gap-4 sm:grid-cols-3">
                  <Input
                    label="Area"
                    name="areaValue"
                    type="number"
                    min={1}
                    defaultValue={listing.areaValue}
                    error={save.fieldErrors?.areaValue}
                  />
                  <Select
                    label="Area type"
                    name="areaType"
                    defaultValue={listing.areaType || (isPlot ? "PLOT" : "CARPET")}
                    options={areaTypeOptions}
                    error={save.fieldErrors?.areaType}
                  />
                  <Select label="Unit" name="areaUnit" defaultValue={listing.areaUnit || "SQ_FT"} options={areaUnitOptions} />
                </div>

                {isPlot ? (
                  <p className="text-[13px] text-ink-soft">A plot has no bedrooms or floor. Those fields are hidden.</p>
                ) : (
                  <>
                    <div className="grid gap-4 sm:grid-cols-3">
                      <Input label="Bedrooms" name="bedrooms" type="number" min={0} max={20} defaultValue={listing.bedrooms} />
                      <Input label="Bathrooms" name="bathrooms" type="number" min={0} max={20} defaultValue={listing.bathrooms} />
                      <Input label="Balconies" name="balconies" type="number" min={0} max={10} defaultValue={listing.balconies} />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input label="Floor" name="floor" type="number" min={0} max={200} defaultValue={listing.floor} hint="0 means ground floor." />
                      <Input label="Total floors" name="totalFloors" type="number" min={1} max={200} defaultValue={listing.totalFloors} />
                    </div>
                  </>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <Select label="Furnishing" name="furnishing" defaultValue={listing.furnishing} placeholder="Not specified" options={furnishingOptions} />
                  <Select label="Facing" name="facing" defaultValue={listing.facing} placeholder="Not specified" options={facingOptions} />
                  <Input
                    label={transactionType === "RENT" ? "Available from" : "Possession by"}
                    name="availableFrom"
                    type="date"
                    defaultValue={listing.availableFrom}
                    hint={transactionType === "RENT" ? "Leave empty for immediate." : undefined}
                  />
                  <Select
                    label="Possession status"
                    name="possessionStatus"
                    defaultValue={listing.possessionStatus}
                    placeholder="Not specified"
                    options={possessionOptions}
                  />
                  <Input label="Age of property (years)" name="ageYears" type="number" min={0} max={100} defaultValue={listing.ageYears} hint="0 means new." />
                </div>
              </div>

              {/* Step 4 */}
              <div hidden={step !== 3} className="flex flex-col gap-4">
                <PhotoUploader listingId={listing.id} initialPhotos={listing.photos} disabled={locked} />
              </div>

              {/* Step 5 */}
              <div hidden={step !== 4} className="flex flex-col gap-4">
                <Input
                  label="Title"
                  name="title"
                  defaultValue={listing.title}
                  maxLength={120}
                  hint="Example: 3 BHK apartment with covered parking in Baner"
                  error={save.fieldErrors?.title}
                />
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="description" className="text-sm font-medium text-ink">
                    Description
                  </label>
                  <textarea
                    id="description"
                    name="description"
                    rows={6}
                    maxLength={4000}
                    defaultValue={listing.description}
                    className="w-full rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2 text-[15px]"
                    placeholder="What is good about this property, and what a visitor should know."
                  />
                  <p className="text-[13px] text-ink-soft">At least 40 characters. Plain words, like a local agent would write.</p>
                </div>

                <fieldset className="flex flex-col gap-3">
                  <legend className="text-sm font-medium text-ink">Amenities</legend>
                  {amenityGroups.map((group) => (
                    <div key={group}>
                      <p className="mb-1 text-[13px] uppercase tracking-wide text-ink-faint">{group}</p>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {amenities
                          .filter((amenity) => amenity.category === group)
                          .map((amenity) => (
                            <Checkbox
                              key={amenity.id}
                              label={amenity.name}
                              name="amenityIds"
                              value={amenity.id}
                              defaultChecked={listing.amenityIds.includes(amenity.id)}
                            />
                          ))}
                      </div>
                    </div>
                  ))}
                </fieldset>
              </div>

              {/* Step 6 */}
              <div hidden={step !== 5} className="flex flex-col gap-4">
                <h2 className="text-lg">Ready to send?</h2>
                {problems.length === 0 ? (
                  <p className="rounded-[var(--radius-sm)] border border-brand/25 bg-brand-soft px-3 py-2.5 text-sm text-brand-dark">
                    Nothing is missing. A person checks every listing within 24 hours.
                  </p>
                ) : (
                  <div className="rounded-[var(--radius-sm)] border border-warn/30 bg-[#fdf6e6] px-3 py-2.5 text-sm text-warn">
                    <p className="font-medium">Before you submit, fix these:</p>
                    <ul className="mt-1 list-disc pl-5">
                      {problems.map((problem) => (
                        <li key={problem}>{problem}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="text-[13px] text-ink-soft">
                  You can keep editing while the listing is a draft. After you submit, it is locked until the
                  review team acts.
                </p>

                {["DRAFT", "NEEDS_CHANGES"].includes(listing.status) ? (
                  <div>
                    <Button type="button" onClick={() => void submitForReview()} disabled={submitPending || problems.length > 0}>
                      {submitPending ? "Sending…" : "Submit for review"}
                    </Button>
                  </div>
                ) : null}

                {submitState.error ? (
                  <p role="alert" className="rounded-[var(--radius-sm)] border border-danger/40 bg-[#fdeceb] px-3 py-2.5 text-sm text-danger">
                    {submitState.error}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-page px-4 py-3 sm:px-5">
              <div className="flex gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => go(Math.max(0, step - 1))} disabled={step === 0}>
                  Back
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => go(Math.min(STEPS.length - 1, step + 1))}
                  disabled={step === STEPS.length - 1}
                >
                  Next
                </Button>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <button type="button" onClick={() => void saveNow()} className="font-medium text-brand hover:underline" disabled={locked}>
                  Save now
                </button>
                <Link href="/dashboard/listings" className="text-ink-soft hover:text-ink">
                  My listings
                </Link>
              </div>
            </div>
          </fieldset>
        </form>

        {/* A separate form, because submit needs its own server action. */}
        <form id={`submit-${listing.id}`} action={submitFormAction} className="hidden">
          <input type="hidden" name="listingId" value={listing.id} />
        </form>
      </div>
    </div>
  );
}
