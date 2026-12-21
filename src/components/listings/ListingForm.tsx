"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ListingStatus } from "@prisma/client";
import {
  Badge,
  Button,
  Checkbox,
  Icon,
  Input,
  Notice,
  NumberInput,
  SegmentedControl,
  Select,
  Textarea,
} from "@/components/ui";
import { ListingCard, type ListingWithBits } from "@/components/listings/ListingCard";
import { PhotoUploader, type UploadedPhoto } from "@/components/listings/PhotoUploader";
import {
  ListingMediaExtras,
  type ListingFloorPlan,
  type ListingVideo,
} from "@/components/listings/ListingMediaExtras";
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
  reraNumber: string;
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
  possessionYear: string;
  availableFrom: string;
  ageYears: string;
  facing: string;
  ownership: string;
  saleType: string;
  parking: string;
  waterSource: string;
  flooring: string;
  overlooking: string[];
  gatedSociety: string;
  preferredTenant: string;
  petsAllowed: string;
  nonVegAllowed: string;
  lockInMonths: string;
  brokerage: string;
  whatsappOptIn: boolean;
  amenityIds: string[];
  photos: UploadedPhoto[];
  videos: ListingVideo[];
  floorPlans: ListingFloorPlan[];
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

/** Which step each field belongs to, so errors show where they can be fixed. */
const FIELD_STEPS: Record<string, number> = {
  transactionType: 0,
  propertyTypeId: 0,
  reraNumber: 0,
  localityId: 1,
  society: 1,
  price: 2,
  pricePeriod: 2,
  deposit: 2,
  maintenance: 2,
  areaValue: 2,
  areaType: 2,
  areaUnit: 2,
  bedrooms: 2,
  bathrooms: 2,
  balconies: 2,
  floor: 2,
  totalFloors: 2,
  furnishing: 2,
  facing: 2,
  availableFrom: 2,
  possessionStatus: 2,
  possessionYear: 2,
  ageYears: 2,
  ownership: 2,
  saleType: 2,
  parking: 2,
  waterSource: 2,
  flooring: 2,
  overlooking: 2,
  gatedSociety: 2,
  preferredTenant: 2,
  petsAllowed: 2,
  nonVegAllowed: 2,
  lockInMonths: 2,
  brokerage: 2,
  whatsappOptIn: 3,
  title: 4,
  description: 4,
};

const FIELD_LABELS: Record<string, string> = {
  transactionType: "Sell or rent",
  propertyTypeId: "Property type",
  reraNumber: "RERA number",
  localityId: "Locality",
  society: "Society or project",
  price: "Price",
  pricePeriod: "Rent period",
  deposit: "Deposit",
  maintenance: "Maintenance",
  areaValue: "Area",
  areaType: "Area type",
  areaUnit: "Area unit",
  bedrooms: "Bedrooms",
  bathrooms: "Bathrooms",
  balconies: "Balconies",
  floor: "Floor",
  totalFloors: "Total floors",
  furnishing: "Furnishing",
  facing: "Facing",
  availableFrom: "Available from",
  possessionStatus: "Possession status",
  possessionYear: "Possession year",
  ageYears: "Age of property",
  ownership: "Ownership",
  saleType: "Sale type",
  parking: "Parking",
  waterSource: "Water source",
  flooring: "Flooring",
  overlooking: "Overlooking",
  gatedSociety: "Gated society",
  preferredTenant: "Preferred tenant",
  petsAllowed: "Pets allowed",
  nonVegAllowed: "Non-vegetarian food allowed",
  lockInMonths: "Lock-in period",
  brokerage: "Brokerage",
  whatsappOptIn: "WhatsApp click-to-chat",
  title: "Title",
  description: "Description",
};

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
  { value: "GUNTHA", label: "guntha" },
  { value: "ACRE", label: "acre" },
  { value: "HECTARE", label: "hectare" },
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

const ownershipOptions = [
  { value: "FREEHOLD", label: "Freehold" },
  { value: "COOPERATIVE", label: "Co-operative society" },
  { value: "LEASEHOLD", label: "Leasehold" },
];

const saleTypeOptions = [
  { value: "RESALE", label: "Resale" },
  { value: "NEW_BOOKING", label: "New booking" },
];

const parkingOptions = [
  { value: "NONE", label: "No parking" },
  { value: "OPEN", label: "Open parking" },
  { value: "COVERED", label: "Covered parking" },
  { value: "BOTH", label: "Open and covered parking" },
];

const waterSourceOptions = [
  { value: "MUNICIPAL", label: "Municipal water" },
  { value: "BOREWELL", label: "Borewell" },
  { value: "BOTH", label: "Municipal and borewell" },
];

const flooringOptions = [
  { value: "MARBLE", label: "Marble" },
  { value: "VITRIFIED", label: "Vitrified tiles" },
  { value: "TILES", label: "Tiles" },
  { value: "WOODEN", label: "Wooden flooring" },
  { value: "GRANITE", label: "Granite" },
  { value: "CEMENT", label: "Cement" },
];

const overlookingOptions = [
  { value: "ROAD", label: "Main road" },
  { value: "GARDEN", label: "Garden" },
  { value: "PARK", label: "Park" },
  { value: "POOL", label: "Swimming pool" },
  { value: "CLUBHOUSE", label: "Clubhouse" },
];

const preferredTenantOptions = [
  { value: "ANY", label: "Anyone" },
  { value: "FAMILY", label: "Family" },
  { value: "BACHELOR", label: "Bachelor" },
  { value: "COMPANY", label: "Company" },
];

const yesNoOptions = [
  { value: "true", label: "Yes" },
  { value: "false", label: "No" },
];

type PreviewSnapshot = {
  title: string;
  description: string;
  transactionType: "BUY" | "RENT";
  propertyTypeId: string;
  localityId: string;
  price: string;
  pricePeriod: string;
  areaValue: string;
  areaUnit: string;
  bedrooms: string;
  floor: string;
  totalFloors: string;
};

function numberOrNull(value: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** The preview gets card URLs; the card wants the storage key again. */
function keyFromCardUrl(url: string): string {
  // Works whether the URL starts with /api/media or an S3 base URL.
  return url.replace(/^.*(?=listings\/)/, "").replace(/-card\.webp$/, "");
}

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
  const [transactionType, setTransactionType] = useState<"BUY" | "RENT">(listing.transactionType ?? "BUY");
  const [propertyTypeId, setPropertyTypeId] = useState(listing.propertyTypeId ?? propertyTypes[0]?.id ?? "");
  const [photos, setPhotos] = useState<UploadedPhoto[]>(listing.photos);
  const [snapshot, setSnapshot] = useState<PreviewSnapshot>(() => ({
    title: listing.title,
    description: listing.description,
    transactionType: listing.transactionType ?? "BUY",
    propertyTypeId: listing.propertyTypeId ?? propertyTypes[0]?.id ?? "",
    localityId: listing.localityId ?? "",
    price: listing.price,
    pricePeriod: listing.pricePeriod || "MONTH",
    areaValue: listing.areaValue,
    areaUnit: listing.areaUnit || "SQ_FT",
    bedrooms: listing.bedrooms,
    floor: listing.floor,
    totalFloors: listing.totalFloors,
  }));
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

  const saveNow = useCallback(async (): Promise<ListingFormState | null> => {
    if (!formRef.current || locked) return null;
    setSave((current) => ({ ...current, status: "saving" }));
    const result = await saveListingAction({}, new FormData(formRef.current));
    if (result.error) {
      setSave({ status: "error", error: result.error });
      return result;
    }
    if (result.fieldErrors && Object.keys(result.fieldErrors).length > 0) {
      setSave((current) => ({
        status: "error",
        fieldErrors: result.fieldErrors,
        error: "Some fields need a fix.",
        problems: current.problems,
      }));
      return result;
    }
    setSave({ status: "saved", at: result.savedAt, problems: result.problems ?? [] });
    // A material edit moves a live listing back to review. Refresh so the badge and
    // the read-only state match the database.
    if (result.status && result.status !== listing.status) router.refresh();
    return result;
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

  /** Reads the form again so the side preview and the review step stay current. */
  function syncPreview(overrides?: Partial<PreviewSnapshot>) {
    const form = formRef.current;
    if (!form) return;
    const data = new FormData(form);
    const value = (name: string) => {
      const raw = data.get(name);
      return typeof raw === "string" ? raw : "";
    };
    setSnapshot({
      title: value("title"),
      description: value("description"),
      transactionType: overrides?.transactionType ?? transactionType,
      propertyTypeId: overrides?.propertyTypeId ?? propertyTypeId,
      localityId: value("localityId"),
      price: value("price"),
      pricePeriod: value("pricePeriod") || "MONTH",
      areaValue: value("areaValue"),
      areaUnit: value("areaUnit") || "SQ_FT",
      bedrooms: value("bedrooms"),
      floor: value("floor"),
      totalFloors: value("totalFloors"),
    });
  }

  function handleFormChange(overrides?: Partial<PreviewSnapshot>) {
    syncPreview(overrides);
    scheduleSave();
  }

  function go(next: number) {
    setStep(next);
    void saveNow();
  }

  function jumpToFirstError(errors: Record<string, string>) {
    const first = Object.keys(errors)[0];
    if (!first) return;
    const target = FIELD_STEPS[first];
    if (target !== undefined && target !== step) setStep(target);
    window.setTimeout(() => {
      document.getElementById(`step-errors-${listing.id}`)?.scrollIntoView({ block: "center" });
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus({ preventScroll: true });
    }, 60);
  }

  async function submitForReview() {
    const result = await saveNow();
    if (!result) return;
    if (result.fieldErrors && Object.keys(result.fieldErrors).length > 0) {
      jumpToFirstError(result.fieldErrors);
      return;
    }
    if (result.error) return;
    if ((result.problems ?? []).length > 0) {
      setStep(5);
      return;
    }
    const target = document.getElementById(`submit-${listing.id}`) as HTMLFormElement | null;
    target?.requestSubmit();
  }

  const problems = save.problems ?? initialProblems;
  const amenityGroups = Array.from(new Set(amenities.map((amenity) => amenity.category)));
  const savedTime = save.at
    ? new Date(save.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })
    : null;
  const saveLabel = locked
    ? "Read-only in this state"
    : save.status === "saving"
      ? "Saving…"
      : save.status === "saved"
        ? `Saved ${savedTime ?? ""}`.trim()
        : save.status === "error"
          ? "Could not save"
          : "Changes save as you type";

  const fieldErrors = save.fieldErrors ?? {};
  const errorNames = Object.keys(fieldErrors);
  const currentErrors = errorNames
    .filter((name) => FIELD_STEPS[name] === step || FIELD_STEPS[name] === undefined)
    .map((name) => ({ name, label: FIELD_LABELS[name] ?? name, message: fieldErrors[name] }));
  const otherErrorSteps = Array.from(
    new Set(errorNames.map((name) => FIELD_STEPS[name]).filter((value): value is number => value !== undefined && value !== step)),
  ).sort((a, b) => a - b);

  const localityName = localities.find((locality) => locality.id === snapshot.localityId)?.name ?? null;
  const typeName = propertyTypes.find((type) => type.id === snapshot.propertyTypeId)?.name ?? null;
  const previewPrice = numberOrNull(snapshot.price);

  const previewListing = {
    id: listing.id,
    transactionType: snapshot.transactionType,
    title: snapshot.title,
    price: previewPrice,
    pricePeriod: snapshot.transactionType === "RENT" && previewPrice !== null ? snapshot.pricePeriod || "MONTH" : null,
    areaValue: numberOrNull(snapshot.areaValue),
    areaUnit: snapshot.areaUnit,
    bedrooms: numberOrNull(snapshot.bedrooms),
    floor: numberOrNull(snapshot.floor),
    totalFloors: numberOrNull(snapshot.totalFloors),
    featured: false,
    featuredUntil: null,
    featuredPaymentId: null,
    publishedAt: null,
    photos: photos.map((photo) => ({
      storageKey: keyFromCardUrl(photo.url),
      width: 800,
      height: 600,
    })),
    locality: snapshot.localityId ? { id: snapshot.localityId, name: localityName ?? "Locality" } : null,
    propertyType: snapshot.propertyTypeId ? { id: snapshot.propertyTypeId, name: typeName ?? "Property" } : null,
    owner: { name: "You", role: "OWNER", agencyName: null },
    isFavorited: false,
    _count: { photos: photos.length },
  } as unknown as ListingWithBits;

  const checklist = [
    { label: "Locality chosen", ok: Boolean(snapshot.localityId) },
    { label: "Price added", ok: previewPrice !== null && previewPrice > 0 },
    { label: "At least one photo", ok: photos.length > 0 },
    { label: "3 photos or more", ok: photos.length >= 3 },
    {
      label: "Title and 40+ character description",
      ok: snapshot.title.trim().length > 0 && snapshot.description.trim().length >= 40,
    },
  ];

  return (
    <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)_300px]">
      <aside className="flex flex-col gap-3 lg:sticky lg:top-24 lg:self-start">
        <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] border border-line bg-surface p-3 lg:flex-col lg:items-start lg:p-4">
          <Badge tone={statusTone[listing.status]}>{statusLabel[listing.status]}</Badge>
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
            <Icon name="eye" size={16} />
            Preview as a visitor
          </Link>
        </div>

        <nav aria-label="Form steps" className="hidden rounded-[var(--radius-md)] border border-line bg-surface p-2 lg:block">
          <ol className="flex flex-col gap-1">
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
                      current ? "bg-brand-soft font-medium text-brand-dark" : "text-ink-soft hover:bg-line-soft hover:text-ink"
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
                      {done ? <Icon name="check" size={16} /> : index + 1}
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
        {save.error && !save.fieldErrors ? <Notice tone="danger">{save.error}</Notice> : null}

        <form
          ref={formRef}
          onInput={() => handleFormChange()}
          onChange={() => handleFormChange()}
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
              <h2 className="mt-0.5 text-xl">
                <span className="lg:hidden">
                  Step {step + 1} of {STEPS.length}: {STEPS[step]}
                </span>
                <span className="hidden lg:inline">{STEPS[step]}</span>
              </h2>
            </div>
            <p className="max-w-xs text-[13px] text-ink-soft">{STEP_HINTS[step]}</p>
          </div>

          {/* Phone progress bar */}
          <div className="h-1 w-full bg-well lg:hidden" aria-hidden>
            <div
              className="h-full bg-brand transition-[width] duration-[var(--duration-fast)]"
              style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
            />
          </div>

          {currentErrors.length > 0 ? (
            <div id={`step-errors-${listing.id}`} className="px-4 pt-4 sm:px-5">
              <Notice tone="danger">
                <p className="font-medium">Fix these fields:</p>
                <ul className="mt-1 list-disc pl-5">
                  {currentErrors.map((item) => (
                    <li key={item.name}>
                      {item.label}: {item.message}
                    </li>
                  ))}
                </ul>
              </Notice>
            </div>
          ) : otherErrorSteps.length > 0 ? (
            <div className="px-4 pt-4 sm:px-5">
              <Notice tone="warn">
                Some fields in Step {otherErrorSteps[0] + 1} ({STEPS[otherErrorSteps[0]]}) need a fix before you submit.
              </Notice>
            </div>
          ) : null}

          <fieldset disabled={locked} className="flex flex-col border-0 p-0">
            <div className="flex flex-col gap-5 px-4 py-5 sm:px-5">
              {/* Step 1 */}
              <div hidden={step !== 0} className="flex flex-col gap-4">
                <SegmentedControl
                  label="Selling or renting out?"
                  showLabel
                  name="transactionType"
                  value={transactionType}
                  onValueChange={(value) => {
                    const next = value === "RENT" ? "RENT" : "BUY";
                    setTransactionType(next);
                    handleFormChange({ transactionType: next });
                  }}
                  options={[
                    { value: "BUY", label: "Sell" },
                    { value: "RENT", label: "Rent out" },
                  ]}
                />

                <Select
                  label="Property type"
                  name="propertyTypeId"
                  value={propertyTypeId}
                  onChange={(event) => {
                    setPropertyTypeId(event.target.value);
                    handleFormChange({ propertyTypeId: event.target.value });
                  }}
                  options={propertyTypes.map((type) => ({ value: type.id, label: type.name }))}
                  error={save.fieldErrors?.propertyTypeId}
                />
                <p className="text-[13px] text-ink-soft">
                  Commercial types like office and shop arrive later. Post residential properties for now.
                </p>
                <Input
                  label="RERA number (optional)"
                  name="reraNumber"
                  defaultValue={listing.reraNumber}
                  maxLength={30}
                  placeholder="e.g. A52100001234"
                  hint="Shown as supplied. Leloghar does not verify RERA registration."
                  error={save.fieldErrors?.reraNumber}
                />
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
                  <NumberInput
                    label={transactionType === "RENT" ? "Rent" : "Price"}
                    name="price"
                    prefix="₹"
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
                    <NumberInput
                      label="Deposit"
                      name="deposit"
                      prefix="₹"
                      min={0}
                      defaultValue={listing.deposit}
                      error={save.fieldErrors?.deposit}
                    />
                    <NumberInput
                      label="Maintenance (per month)"
                      name="maintenance"
                      prefix="₹"
                      min={0}
                      defaultValue={listing.maintenance}
                      error={save.fieldErrors?.maintenance}
                    />
                    <Checkbox
                      label="Maintenance included in rent"
                      name="maintenanceIncluded"
                      defaultChecked={listing.maintenanceIncluded}
                    />
                  </div>
                ) : null}

                <Checkbox label="Price is negotiable" name="negotiable" defaultChecked={listing.negotiable} />

                <div className="grid gap-4 sm:grid-cols-3">
                  <NumberInput
                    label="Area"
                    name="areaValue"
                    preview={false}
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
                  <Select
                    label="Unit"
                    name="areaUnit"
                    defaultValue={listing.areaUnit || "SQ_FT"}
                    options={areaUnitOptions}
                    error={save.fieldErrors?.areaUnit}
                  />
                </div>

                {isPlot ? (
                  <p className="text-[13px] text-ink-soft">A plot has no bedrooms or floor. Those fields are hidden.</p>
                ) : (
                  <>
                    <div className="grid gap-4 sm:grid-cols-3">
                      <NumberInput
                        label="Bedrooms"
                        name="bedrooms"
                        preview={false}
                        min={0}
                        max={20}
                        defaultValue={listing.bedrooms}
                        error={save.fieldErrors?.bedrooms}
                      />
                      <NumberInput
                        label="Bathrooms"
                        name="bathrooms"
                        preview={false}
                        min={0}
                        max={20}
                        defaultValue={listing.bathrooms}
                        error={save.fieldErrors?.bathrooms}
                      />
                      <NumberInput
                        label="Balconies"
                        name="balconies"
                        preview={false}
                        min={0}
                        max={10}
                        defaultValue={listing.balconies}
                        error={save.fieldErrors?.balconies}
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <NumberInput
                        label="Floor"
                        name="floor"
                        preview={false}
                        min={0}
                        max={200}
                        defaultValue={listing.floor}
                        hint="0 means ground floor."
                        error={save.fieldErrors?.floor}
                      />
                      <NumberInput
                        label="Total floors"
                        name="totalFloors"
                        preview={false}
                        min={1}
                        max={200}
                        defaultValue={listing.totalFloors}
                        error={save.fieldErrors?.totalFloors}
                      />
                    </div>
                  </>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <Select
                    label="Furnishing"
                    name="furnishing"
                    defaultValue={listing.furnishing}
                    placeholder="Not specified"
                    options={furnishingOptions}
                    error={save.fieldErrors?.furnishing}
                  />
                  <Select
                    label="Facing"
                    name="facing"
                    defaultValue={listing.facing}
                    placeholder="Not specified"
                    options={facingOptions}
                    error={save.fieldErrors?.facing}
                  />
                  <Input
                    label={transactionType === "RENT" ? "Available from" : "Possession by"}
                    name="availableFrom"
                    type="date"
                    defaultValue={listing.availableFrom}
                    hint={transactionType === "RENT" ? "Leave empty for immediate." : undefined}
                    error={save.fieldErrors?.availableFrom}
                  />
                  <Select
                    label="Possession status"
                    name="possessionStatus"
                    defaultValue={listing.possessionStatus}
                    placeholder="Not specified"
                    options={possessionOptions}
                    error={save.fieldErrors?.possessionStatus}
                  />
                  <Input
                    label="Age of property (years)"
                    name="ageYears"
                    type="number"
                    min={0}
                    max={100}
                    defaultValue={listing.ageYears}
                    hint="0 means new."
                    error={save.fieldErrors?.ageYears}
                  />
                </div>

                <div className="flex flex-col gap-4 border-t border-line pt-4">
                  <h3 className="text-base font-medium text-ink">More about the property</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Select
                      label="Ownership"
                      name="ownership"
                      defaultValue={listing.ownership}
                      placeholder="Not specified"
                      options={ownershipOptions}
                      error={save.fieldErrors?.ownership}
                    />
                    {transactionType === "BUY" ? (
                      <>
                        <Select
                          label="Sale type"
                          name="saleType"
                          defaultValue={listing.saleType}
                          placeholder="Not specified"
                          options={saleTypeOptions}
                          error={save.fieldErrors?.saleType}
                        />
                        <Input
                          label="Possession year (optional)"
                          name="possessionYear"
                          type="number"
                          min={2000}
                          max={2100}
                          defaultValue={listing.possessionYear}
                          hint="For under-construction or new homes."
                          error={save.fieldErrors?.possessionYear}
                        />
                      </>
                    ) : null}
                    <Select
                      label="Parking"
                      name="parking"
                      defaultValue={listing.parking}
                      placeholder="Not specified"
                      options={parkingOptions}
                      error={save.fieldErrors?.parking}
                    />
                    <Select
                      label="Water source"
                      name="waterSource"
                      defaultValue={listing.waterSource}
                      placeholder="Not specified"
                      options={waterSourceOptions}
                      error={save.fieldErrors?.waterSource}
                    />
                    <Select
                      label="Flooring"
                      name="flooring"
                      defaultValue={listing.flooring}
                      placeholder="Not specified"
                      options={flooringOptions}
                      error={save.fieldErrors?.flooring}
                    />
                    <Select
                      label="Gated society"
                      name="gatedSociety"
                      defaultValue={listing.gatedSociety}
                      placeholder="Not specified"
                      options={yesNoOptions}
                      error={save.fieldErrors?.gatedSociety}
                    />
                  </div>
                  <fieldset className="flex flex-col gap-2">
                    <legend className="text-sm font-medium text-ink">Overlooking</legend>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                      {overlookingOptions.map((option) => (
                        <Checkbox
                          key={option.value}
                          label={option.label}
                          name="overlooking"
                          value={option.value}
                          defaultChecked={listing.overlooking.includes(option.value)}
                        />
                      ))}
                    </div>
                  </fieldset>
                </div>

                {transactionType === "RENT" ? (
                  <div className="flex flex-col gap-4 border-t border-line pt-4">
                    <h3 className="text-base font-medium text-ink">Rent preferences</h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Select
                        label="Preferred tenant"
                        name="preferredTenant"
                        defaultValue={listing.preferredTenant}
                        placeholder="Not specified"
                        options={preferredTenantOptions}
                        error={save.fieldErrors?.preferredTenant}
                      />
                      <Select
                        label="Pets allowed"
                        name="petsAllowed"
                        defaultValue={listing.petsAllowed}
                        placeholder="Not specified"
                        options={yesNoOptions}
                        error={save.fieldErrors?.petsAllowed}
                      />
                      <Select
                        label="Non-vegetarian food allowed"
                        name="nonVegAllowed"
                        defaultValue={listing.nonVegAllowed}
                        placeholder="Not specified"
                        options={yesNoOptions}
                        error={save.fieldErrors?.nonVegAllowed}
                      />
                      <NumberInput
                        label="Lock-in period (months)"
                        name="lockInMonths"
                        min={0}
                        max={60}
                        defaultValue={listing.lockInMonths}
                        error={save.fieldErrors?.lockInMonths}
                      />
                      <NumberInput
                        label="Brokerage (one-time)"
                        name="brokerage"
                        prefix="₹"
                        min={0}
                        defaultValue={listing.brokerage}
                        hint="Leave empty if there is no brokerage."
                        error={save.fieldErrors?.brokerage}
                      />
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Step 4 */}
              <div hidden={step !== 3} className="flex flex-col gap-4">
                <PhotoUploader
                  listingId={listing.id}
                  initialPhotos={listing.photos}
                  disabled={locked}
                  onPhotosChange={setPhotos}
                />
                <ListingMediaExtras
                  listingId={listing.id}
                  videos={listing.videos}
                  floorPlans={listing.floorPlans}
                  disabled={locked}
                />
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
                <Textarea
                  label="Description"
                  name="description"
                  rows={6}
                  maxLength={4000}
                  defaultValue={listing.description}
                  placeholder="What is good about this property, and what a visitor should know."
                  hint="At least 40 characters. Plain words, like a local agent would write."
                  error={save.fieldErrors?.description}
                />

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

                <div className="rounded-[var(--radius-sm)] border border-line bg-page p-3">
                  <Checkbox
                    label="Allow WhatsApp click-to-chat on this listing"
                    name="whatsappOptIn"
                    defaultChecked={listing.whatsappOptIn}
                  />
                  <p className="mt-1 pl-7 text-[12px] text-ink-soft">
                    Off by default. When on, signed-in visitors can open WhatsApp with your account phone number.
                    Each click is logged like a phone reveal.
                  </p>
                </div>
              </div>

              {/* Step 6 */}
              <div hidden={step !== 5} className="flex flex-col gap-4">
                <div className="flex flex-col gap-4">
                  <div className="w-full max-w-[280px]">
                    <ListingCard listing={previewListing} href={`/dashboard/listings/${listing.id}/preview`} preview />
                  </div>

                  <div className="flex flex-col gap-3">
                    <div>
                      <h2 className="text-lg">Ready to send?</h2>
                      <p className="mt-1 text-[13px] text-ink-soft">
                        This is how buyers will see your card. Check the list before you submit.
                      </p>
                    </div>
                    <ul className="flex flex-col gap-1.5 rounded-[var(--radius-sm)] border border-line bg-page p-3 text-sm">
                      {checklist.map((item) => (
                        <li key={item.label} className="flex items-center gap-2">
                          <Icon
                            name={item.ok ? "check-circle" : "close"}
                            size={16}
                            className={item.ok ? "text-success" : "text-ink-faint"}
                          />
                          <span className={item.ok ? "text-ink" : "text-ink-soft"}>{item.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {problems.length === 0 ? (
                  <Notice tone="success">Nothing is missing. A person checks every listing within 24 hours.</Notice>
                ) : (
                  <Notice tone="warn">
                    <p className="font-medium">Before you submit, fix these:</p>
                    <ul className="mt-1 list-disc pl-5">
                      {problems.map((problem) => (
                        <li key={problem}>{problem}</li>
                      ))}
                    </ul>
                  </Notice>
                )}

                <p className="text-[13px] text-ink-soft">
                  You can keep editing while the listing is a draft. After you submit, it is locked until the
                  review team acts.
                </p>

                {["DRAFT", "NEEDS_CHANGES"].includes(listing.status) ? (
                  <div>
                    <Button
                      type="button"
                      onClick={() => void submitForReview()}
                      loading={submitPending}
                      disabled={problems.length > 0}
                    >
                      {submitPending ? "Sending…" : "Submit for review"}
                    </Button>
                  </div>
                ) : null}

                {submitState.error ? <Notice tone="danger">{submitState.error}</Notice> : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-page px-4 py-3 sm:px-5">
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => go(Math.max(0, step - 1))}
                  disabled={step === 0}
                >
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
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  onClick={() => void saveNow()}
                  disabled={locked}
                >
                  Save now
                </Button>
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

      {/* Desktop: live card preview beside the form. */}
      <aside className="hidden xl:sticky xl:top-24 xl:block xl:self-start" aria-label="Listing preview">
        <p className="mb-2 text-[11px] font-semibold tracking-[0.16em] text-clay uppercase">Preview as a visitor</p>
        <ListingCard listing={previewListing} href={`/dashboard/listings/${listing.id}/preview`} preview />
        <p className="mt-2 text-[13px] text-ink-soft">
          Updates as you type. Buyers see this card in search and on the home page.
        </p>
      </aside>
    </div>
  );
}
