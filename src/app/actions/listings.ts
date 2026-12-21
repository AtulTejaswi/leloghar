"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ListingStatus } from "@prisma/client";
import { db } from "@/server/db";
import { requireUser } from "@/server/auth/require";
import { getOwnedListing } from "@/server/listings/queries";
import { listingDraftSchema, publishProblems } from "@/server/listings/schema";
import { changeStatus, isMaterialChange } from "@/server/listings/status";
import { fieldErrors } from "@/server/auth/validation";
import { deleteObject } from "@/server/storage/s3";

export type ListingFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** What still blocks a submit. Shown on the review step. */
  problems?: string[];
  status?: ListingStatus;
  savedAt?: number;
};

/** Statuses where the owner may change the facts of a listing. */
const EDITABLE: ListingStatus[] = ["DRAFT", "NEEDS_CHANGES", "PUBLISHED", "PAUSED"];

const SUBMITTABLE: ListingStatus[] = ["DRAFT", "NEEDS_CHANGES"];

function num(formData: FormData, name: string): string | undefined {
  const value = formData.get(name);
  return typeof value === "string" ? value : undefined;
}

function pickValues(formData: FormData) {
  return {
    transactionType: num(formData, "transactionType"),
    propertyTypeId: num(formData, "propertyTypeId"),
    cityId: num(formData, "cityId"),
    localityId: num(formData, "localityId"),
    society: num(formData, "society"),
    title: num(formData, "title"),
    description: num(formData, "description"),
    reraNumber: num(formData, "reraNumber"),
    price: num(formData, "price"),
    pricePeriod: num(formData, "pricePeriod"),
    deposit: num(formData, "deposit"),
    maintenance: num(formData, "maintenance"),
    maintenanceIncluded: formData.get("maintenanceIncluded") === "on",
    negotiable: formData.get("negotiable") === "on",
    areaValue: num(formData, "areaValue"),
    areaType: num(formData, "areaType"),
    areaUnit: num(formData, "areaUnit"),
    bedrooms: num(formData, "bedrooms"),
    bathrooms: num(formData, "bathrooms"),
    balconies: num(formData, "balconies"),
    floor: num(formData, "floor"),
    totalFloors: num(formData, "totalFloors"),
    furnishing: num(formData, "furnishing"),
    availableFrom: num(formData, "availableFrom"),
    possessionStatus: num(formData, "possessionStatus"),
    possessionYear: num(formData, "possessionYear"),
    ageYears: num(formData, "ageYears"),
    facing: num(formData, "facing"),
    ownership: num(formData, "ownership"),
    saleType: num(formData, "saleType"),
    parking: num(formData, "parking"),
    waterSource: num(formData, "waterSource"),
    flooring: num(formData, "flooring"),
    overlooking: formData.getAll("overlooking").filter((value): value is string => typeof value === "string"),
    gatedSociety: num(formData, "gatedSociety"),
    preferredTenant: num(formData, "preferredTenant"),
    petsAllowed: num(formData, "petsAllowed"),
    nonVegAllowed: num(formData, "nonVegAllowed"),
    lockInMonths: num(formData, "lockInMonths"),
    brokerage: num(formData, "brokerage"),
    whatsappOptIn: formData.get("whatsappOptIn") === "on",
    amenityIds: formData.getAll("amenityIds").filter((value): value is string => typeof value === "string"),
  };
}

/** A plot has no bedrooms and no floor. Clear them so no wrong value reaches the database. */
function normaliseForType<T extends { propertyTypeId?: string | null; areaType?: string | null }>(
  values: T,
  isPlot: boolean,
) {
  if (!isPlot) return values;
  return { ...values, bedrooms: null, bathrooms: null, floor: null, totalFloors: null, areaType: "PLOT" as const };
}

async function isPlotType(propertyTypeId: string | null | undefined): Promise<boolean> {
  if (!propertyTypeId) return false;
  const type = await db.propertyType.findUnique({ where: { id: propertyTypeId }, select: { slug: true } });
  return type?.slug === "plot";
}

/** Creates an empty draft and sends the owner to step 1. */
export async function createDraftAction(formData: FormData): Promise<void> {
  const user = await requireUser();

  const transactionType = formData.get("transactionType") === "RENT" ? "RENT" : "BUY";
  const propertyTypeId = num(formData, "propertyTypeId") || null;

  const listing = await db.listing.create({
    data: { ownerId: user.id, transactionType, propertyTypeId },
  });

  redirect(`/dashboard/listings/${listing.id}/edit`);
}

/** Saves every field of the form. Called by "Save", "Next" and the autosave timer. */
export async function saveListingAction(
  _prev: ListingFormState,
  formData: FormData,
): Promise<ListingFormState> {
  const user = await requireUser();
  const listingId = num(formData, "listingId");
  if (!listingId) return { error: "Missing listing." };

  const listing = await getOwnedListing(listingId, user.id);
  if (!listing) return { error: "Not found" };
  if (!EDITABLE.includes(listing.status)) {
    return { error: "This listing cannot be edited in its current state." };
  }

  const parsed = listingDraftSchema.safeParse(pickValues(formData));
  if (!parsed.success) {
    return { fieldErrors: fieldErrors(parsed.error), status: listing.status };
  }

  const values = normaliseForType(parsed.data, await isPlotType(parsed.data.propertyTypeId));

  // The form sends the whole locality list id; keep city in step with the locality.
  let cityId = values.cityId ?? null;
  if (values.localityId) {
    const locality = await db.locality.findUnique({
      where: { id: values.localityId },
      select: { cityId: true },
    });
    if (!locality) return { fieldErrors: { localityId: "Choose a locality from the list." }, status: listing.status };
    // Never trust the browser for this link: read the city from the locality row.
    cityId = locality.cityId;
  }

  const before = {
    price: listing.price,
    cityId: listing.cityId,
    localityId: listing.localityId,
    propertyTypeId: listing.propertyTypeId,
    areaValue: listing.areaValue,
    areaType: listing.areaType,
    areaUnit: listing.areaUnit,
  };
  const after = {
    price: values.price ?? null,
    cityId,
    localityId: values.localityId ?? null,
    propertyTypeId: values.propertyTypeId ?? null,
    areaValue: values.areaValue ?? null,
    areaType: values.areaType ?? null,
    areaUnit: values.areaUnit ?? null,
  };

  await db.$transaction(async (tx) => {
    await tx.listing.update({
      where: { id: listing.id },
      data: {
        transactionType: values.transactionType ?? listing.transactionType,
        propertyTypeId: values.propertyTypeId ?? null,
        cityId,
        localityId: values.localityId ?? null,
        society: values.society ?? null,
        title: values.title ?? "",
        description: values.description ?? "",
        reraNumber: values.reraNumber ?? null,
        price: values.price ?? null,
        pricePeriod: values.pricePeriod ?? null,
        deposit: values.deposit ?? null,
        maintenance: values.maintenance ?? null,
        maintenanceIncluded: values.maintenanceIncluded,
        negotiable: values.negotiable,
        areaValue: values.areaValue ?? null,
        areaType: values.areaType ?? null,
        areaUnit: values.areaUnit ?? null,
        bedrooms: values.bedrooms ?? null,
        bathrooms: values.bathrooms ?? null,
        balconies: values.balconies ?? null,
        floor: values.floor ?? null,
        totalFloors: values.totalFloors ?? null,
        furnishing: values.furnishing ?? null,
        availableFrom: values.availableFrom ?? null,
        possessionStatus: values.possessionStatus ?? null,
        possessionYear: values.possessionYear ?? null,
        ageYears: values.ageYears ?? null,
        facing: values.facing ?? null,
        ownership: values.ownership ?? null,
        saleType: values.saleType ?? null,
        parking: values.parking ?? null,
        waterSource: values.waterSource ?? null,
        flooring: values.flooring ?? null,
        overlooking: values.overlooking ?? [],
        gatedSociety: values.gatedSociety ?? null,
        // Rent-only fields are cleared on a sale listing so no stale rent facts remain.
        preferredTenant:
          (values.transactionType ?? listing.transactionType) === "RENT" ? (values.preferredTenant ?? null) : null,
        petsAllowed: (values.transactionType ?? listing.transactionType) === "RENT" ? (values.petsAllowed ?? null) : null,
        nonVegAllowed:
          (values.transactionType ?? listing.transactionType) === "RENT" ? (values.nonVegAllowed ?? null) : null,
        lockInMonths: (values.transactionType ?? listing.transactionType) === "RENT" ? (values.lockInMonths ?? null) : null,
        brokerage: (values.transactionType ?? listing.transactionType) === "RENT" ? (values.brokerage ?? null) : null,
        whatsappOptIn: values.whatsappOptIn,
        amenities: {
          deleteMany: {},
          create: (values.amenityIds ?? []).slice(0, 30).map((amenityId) => ({ amenityId })),
        },
      },
    });
  });

  let status = listing.status;
  if (listing.status === "PUBLISHED" || listing.status === "PAUSED") {
    const material = isMaterialChange(before, after);
    if (material) {
      // A live listing that changes price, place, type or area goes back to review.
      const moved = await changeStatus({
        listingId: listing.id,
        actorId: user.id,
        actorRole: user.role,
        to: "PENDING_REVIEW",
        materialChange: true,
        // The owner caused this, but the move itself is the system's (SRS 5).
        asSystem: true,
      });
      if (moved.ok) status = moved.status;
    }
  }

  const problems = await collectProblems(listing.id);
  revalidatePath("/dashboard/listings");
  return { ok: true, status, problems, savedAt: Date.now() };
}

async function collectProblems(listingId: string): Promise<string[]> {
  const listing = await db.listing.findUniqueOrThrow({
    where: { id: listingId },
    include: { photos: { select: { id: true, kind: true } }, propertyType: true },
  });
  return publishProblems({
    transactionType: listing.transactionType,
    propertyTypeId: listing.propertyTypeId,
    cityId: listing.cityId,
    localityId: listing.localityId,
    title: listing.title,
    description: listing.description,
    price: listing.price,
    pricePeriod: listing.pricePeriod,
    areaValue: listing.areaValue,
    areaType: listing.areaType,
    areaUnit: listing.areaUnit,
    photoCount: listing.photos.filter((photo) => photo.kind === "PHOTO").length,
    isPlot: listing.propertyType?.slug === "plot",
    status: listing.status,
  });
}

/** Owner submits a draft or a fixed listing for review. */
export async function submitListingAction(
  _prev: ListingFormState,
  formData: FormData,
): Promise<ListingFormState> {
  const user = await requireUser();
  const listingId = num(formData, "listingId");
  if (!listingId) return { error: "Missing listing." };

  const listing = await getOwnedListing(listingId, user.id);
  if (!listing) return { error: "Not found" };
  if (!SUBMITTABLE.includes(listing.status)) {
    return { error: "This listing is already with the review team.", status: listing.status };
  }

  const problems = await collectProblems(listing.id);
  if (problems.length > 0) return { problems, error: "Fix the items below before you submit." };

  const moved = await changeStatus({
    listingId: listing.id,
    actorId: user.id,
    actorRole: user.role,
    to: "PENDING_REVIEW",
  });
  if (!moved.ok) return { error: moved.error };

  revalidatePath("/dashboard/listings");
  redirect("/dashboard/listings?submitted=1");
}

/** Pause, resume, close or renew. One function, one state machine (LIST-07). */
export async function listingStatusAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const listingId = num(formData, "listingId");
  const intent = num(formData, "intent");
  if (!listingId || !intent) redirect("/dashboard/listings");

  const targets: Record<string, ListingStatus> = {
    pause: "PAUSED",
    resume: "PUBLISHED",
    close: "CLOSED",
    renew: "PENDING_REVIEW",
  };
  const to = targets[intent];
  if (!to) redirect("/dashboard/listings");

  await changeStatus({
    listingId,
    actorId: user.id,
    actorRole: user.role,
    to,
    materialChange: false,
  });

  revalidatePath("/dashboard/listings");
  redirect("/dashboard/listings?saved=1");
}

/** Drafts only. Live listings are closed, not deleted, so history stays honest. */
export async function deleteListingAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const listingId = num(formData, "listingId");
  if (!listingId) redirect("/dashboard/listings");

  const listing = await db.listing.findFirst({
    where: { id: listingId, ownerId: user.id, status: "DRAFT" },
    include: { photos: true },
  });
  if (!listing) redirect("/dashboard/listings");

  for (const photo of listing.photos) {
    for (const size of ["full", "card", "thumb"]) {
      await deleteObject(`${photo.storageKey}-${size}.webp`);
    }
  }
  await db.listing.delete({ where: { id: listing.id } });

  revalidatePath("/dashboard/listings");
  redirect("/dashboard/listings?deleted=1");
}

/** One-click switch from a seeker account to an owner account. */
export async function becomeOwnerAction(): Promise<void> {
  const user = await requireUser();
  if (user.role === "SEEKER") {
    await db.user.update({ where: { id: user.id }, data: { role: "OWNER" } });
    // Refresh the session view on the next request; the role lives in the user row.
    revalidatePath("/", "layout");
  }
  redirect("/dashboard/listings");
}
