"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { requireAdmin, requireAdminRole } from "@/server/admin/require";
import { confirmEnrolment, startEnrolment, verifySecondFactor } from "@/server/admin/credential";
import { passAdminSecondFactor } from "@/server/auth/session";
import { consumeRateLimit } from "@/server/auth/rate-limit";
import { recordAudit } from "@/server/admin/audit";
import {
  completeVerification,
  decideListing,
  declineVerificationRequest,
  restoreListing,
  revokeVerification,
  reviewAgentApplication,
  reviewReport,
  setUserStatus,
  suspendListing,
  type Decision,
} from "@/server/admin/moderate";

/** Server actions for the admin area. Each one re-checks the session itself. */

function text(formData: FormData, name: string): string | null {
  const value = formData.get(name);
  return typeof value === "string" ? value : null;
}

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "127.0.0.1";
}

/** Back to the page with a short message. The UI reads ?ok= or ?err=. */
function backTo(path: string, result: { ok: boolean; error?: string }): never {
  const url = new URL(path, "http://local");
  if (result.ok) url.searchParams.set("ok", "1");
  else url.searchParams.set("err", result.error ?? "Something went wrong.");
  redirect(`${url.pathname}${url.search}`);
}

// ---------------------------------------------------------------------------
// Second factor
// ---------------------------------------------------------------------------

/** The secret and the recovery codes are needed once, on the next page only. */
const SETUP_COOKIE = "lelo_admin_setup";

export async function startEnrolmentAction(): Promise<void> {
  const user = await requireAdminRole();
  const enrolment = await startEnrolment({ id: user.id, email: user.email, phone: user.phone });

  const jar = await cookies();
  jar.set(SETUP_COOKIE, JSON.stringify(enrolment), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/admin/2fa",
    maxAge: 15 * 60,
  });
  redirect("/admin/2fa?setup=1");
}

export async function confirmEnrolmentAction(formData: FormData): Promise<void> {
  const user = await requireAdminRole();
  const code = text(formData, "code")?.trim() ?? "";

  const result = await confirmEnrolment(user.id, code);
  if (!result.ok) backTo("/admin/2fa?setup=1", { ok: false, error: result.error });

  await passAdminSecondFactor();
  (await cookies()).delete(SETUP_COOKIE);
  await recordAudit({
    actor: { id: user.id, email: user.email },
    action: "ADMIN_2FA_ENABLED",
    entityType: "ADMIN",
    entityId: user.id,
    summary: "Second factor set up",
    ip: await clientIp(),
  });
  redirect("/admin?ok=1");
}

export async function verifySecondFactorAction(formData: FormData): Promise<void> {
  const user = await requireAdminRole();
  const code = text(formData, "code")?.trim() ?? "";

  const ip = await clientIp();
  // Guessing codes is slow and noisy, but rate limit it anyway.
  const limit = await consumeRateLimit(`admin-2fa:${user.id}`, 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    backTo("/admin/2fa", { ok: false, error: "Too many codes. Wait 15 minutes and try again." });
  }

  const result = await verifySecondFactor(user.id, code);
  if (!result.ok) backTo("/admin/2fa", result);

  await passAdminSecondFactor();
  await recordAudit({
    actor: { id: user.id, email: user.email },
    action: "ADMIN_2FA_PASSED",
    entityType: "ADMIN",
    entityId: user.id,
    summary: "Second factor passed",
    ip,
  });
  redirect("/admin");
}

// ---------------------------------------------------------------------------
// Listings
// ---------------------------------------------------------------------------

export async function decideListingAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const listingId = text(formData, "listingId") ?? "";
  const decision = text(formData, "decision") as Decision | null;
  const path = `/admin/listings/${listingId}`;

  if (decision !== "approve" && decision !== "changes" && decision !== "reject") {
    backTo(path, { ok: false, error: "Unknown action." });
  }

  const result = await decideListing({
    actor: { id: user.id, email: user.email },
    listingId,
    decision,
    reasonCode: text(formData, "reasonCode"),
    reasonText: text(formData, "reasonText"),
    ip: await clientIp(),
  });

  revalidatePath("/admin/listings");
  revalidatePath("/dashboard/listings");
  backTo(result.ok ? "/admin/listings?ok=1" : path, result);
}

export async function suspendListingAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const listingId = text(formData, "listingId") ?? "";
  const result = await suspendListing({
    actor: { id: user.id, email: user.email },
    listingId,
    reasonCode: text(formData, "reasonCode"),
    reasonText: text(formData, "reasonText"),
    ip: await clientIp(),
  });

  revalidatePath("/admin/listings");
  backTo(`/admin/listings/${listingId}`, result);
}

export async function restoreListingAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const listingId = text(formData, "listingId") ?? "";
  const result = await restoreListing({
    actor: { id: user.id, email: user.email },
    listingId,
    reasonText: text(formData, "reasonText"),
    ip: await clientIp(),
  });

  revalidatePath("/admin/listings");
  backTo(`/admin/listings/${listingId}`, result);
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export async function setUserStatusAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const targetId = text(formData, "userId") ?? "";
  const suspend = text(formData, "suspend") === "1";

  const result = await setUserStatus({
    actor: { id: user.id, email: user.email },
    userId: targetId,
    suspend,
    reasonText: text(formData, "reasonText"),
    ip: await clientIp(),
  });

  backTo(`/admin/users?q=${encodeURIComponent(text(formData, "returnQuery") ?? "")}`, result);
}

// ---------------------------------------------------------------------------
// Reports and agent applications
// ---------------------------------------------------------------------------

export async function reviewReportAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const reportId = text(formData, "reportId") ?? "";
  const status = text(formData, "status");

  if (status !== "IN_REVIEW" && status !== "RESOLVED" && status !== "DISMISSED") {
    backTo(`/admin/reports/${reportId}`, { ok: false, error: "Unknown action." });
  }

  const result = await reviewReport({
    actor: { id: user.id, email: user.email },
    reportId,
    status,
    outcome: text(formData, "outcome"),
    ip: await clientIp(),
  });

  revalidatePath("/admin/reports");
  backTo(result.ok ? "/admin/reports?ok=1" : `/admin/reports/${reportId}`, result);
}

export async function reviewAgentApplicationAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const applicationId = text(formData, "applicationId") ?? "";
  const approve = text(formData, "approve") === "1";

  const result = await reviewAgentApplication({
    actor: { id: user.id, email: user.email },
    applicationId,
    approve,
    reasonText: text(formData, "reasonText"),
    ip: await clientIp(),
  });

  revalidatePath("/admin/agents");
  backTo("/admin/agents", result);
}

// ---------------------------------------------------------------------------
// Verification visits (Phase 3)
// ---------------------------------------------------------------------------

function parseVisitDate(value: string | null): Date {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(NaN);
  // Noon UTC keeps the calendar date stable across Indian and server time zones.
  return new Date(`${value}T12:00:00.000Z`);
}

export async function completeVerificationAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const listingId = text(formData, "listingId") ?? "";
  const requestId = text(formData, "requestId") || null;
  const verifiedAt = parseVisitDate(text(formData, "verifiedDate"));
  const evidenceKeys = (text(formData, "evidenceKeys") ?? "")
    .split(/[\n,]+/)
    .map((key) => key.trim())
    .filter(Boolean);

  const result = await completeVerification({
    actor: { id: user.id, email: user.email },
    listingId,
    requestId,
    verifiedAt,
    visitNotes: text(formData, "visitNotes"),
    evidenceKeys,
    ip: await clientIp(),
  });

  revalidatePath("/admin");
  revalidatePath("/admin/verifications");
  revalidatePath(`/admin/listings/${listingId}`);
  revalidatePath("/search");
  revalidatePath(`/property/${listingId}`);
  backTo("/admin/verifications", result);
}

export async function declineVerificationRequestAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const requestId = text(formData, "requestId") ?? "";
  const result = await declineVerificationRequest({
    actor: { id: user.id, email: user.email },
    requestId,
    note: text(formData, "note"),
    ip: await clientIp(),
  });

  revalidatePath("/admin");
  revalidatePath("/admin/verifications");
  backTo("/admin/verifications", result);
}

export async function revokeVerificationAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const verificationId = text(formData, "verificationId") ?? "";
  const result = await revokeVerification({
    actor: { id: user.id, email: user.email },
    verificationId,
    ip: await clientIp(),
  });

  revalidatePath("/admin");
  revalidatePath("/admin/verifications");
  revalidatePath("/search");
  backTo("/admin/verifications", result);
}

// ---------------------------------------------------------------------------
// Taxonomy (ADM-07)
// ---------------------------------------------------------------------------

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function addLocalityAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const cityId = text(formData, "cityId") ?? "";
  const name = text(formData, "name")?.trim() ?? "";
  if (name.length < 2) backTo("/admin/taxonomy", { ok: false, error: "Write a locality name." });

  const city = await db.city.findUnique({ where: { id: cityId }, select: { id: true, name: true } });
  if (!city) backTo("/admin/taxonomy", { ok: false, error: "Choose a city." });

  const existing = await db.locality.findUnique({
    where: { cityId_slug: { cityId, slug: slugify(name) } },
    select: { id: true },
  });
  if (existing) backTo("/admin/taxonomy", { ok: false, error: "That locality already exists." });

  const created = await db.locality.create({ data: { cityId, name, slug: slugify(name) } });
  await recordAudit({
    actor: { id: user.id, email: user.email },
    action: "LOCALITY_ADDED",
    entityType: "LOCALITY",
    entityId: created.id,
    summary: `Added locality ${name} in ${city.name}`,
    ip: await clientIp(),
  });
  revalidatePath("/admin/taxonomy");
  backTo("/admin/taxonomy", { ok: true });
}

export async function updateLocalityAboutAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const id = text(formData, "id") ?? "";
  const about = (text(formData, "about") ?? "").trim().slice(0, 2000);
  const locality = await db.locality.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!locality) backTo("/admin/taxonomy", { ok: false, error: "Not found." });

  await db.locality.update({ where: { id }, data: { about: about || null } });
  await recordAudit({
    actor: { id: user.id, email: user.email },
    action: "LOCALITY_ABOUT_UPDATED",
    entityType: "LOCALITY",
    entityId: id,
    summary: `Updated landing-page description for ${locality.name}`,
    ip: await clientIp(),
  });
  revalidatePath("/admin/taxonomy");
  backTo("/admin/taxonomy", { ok: true });
}

export async function toggleLocalityAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const id = text(formData, "id") ?? "";
  const locality = await db.locality.findUnique({ where: { id }, select: { id: true, name: true, isActive: true } });
  if (!locality) backTo("/admin/taxonomy", { ok: false, error: "Not found." });

  await db.locality.update({ where: { id }, data: { isActive: !locality.isActive } });
  await recordAudit({
    actor: { id: user.id, email: user.email },
    action: locality.isActive ? "LOCALITY_HIDDEN" : "LOCALITY_SHOWN",
    entityType: "LOCALITY",
    entityId: id,
    summary: `${locality.isActive ? "Hid" : "Showed"} locality ${locality.name}`,
    ip: await clientIp(),
  });
  revalidatePath("/admin/taxonomy");
  backTo("/admin/taxonomy", { ok: true });
}

export async function addAmenityAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const name = text(formData, "name")?.trim() ?? "";
  const category = text(formData, "category")?.trim() || "general";
  if (name.length < 2) backTo("/admin/taxonomy", { ok: false, error: "Write an amenity name." });

  const slug = slugify(name);
  const exists = await db.amenity.findUnique({ where: { slug }, select: { id: true } });
  if (exists) backTo("/admin/taxonomy", { ok: false, error: "That amenity already exists." });

  const created = await db.amenity.create({ data: { name, slug, category } });
  await recordAudit({
    actor: { id: user.id, email: user.email },
    action: "AMENITY_ADDED",
    entityType: "AMENITY",
    entityId: created.id,
    summary: `Added amenity ${name}`,
    ip: await clientIp(),
  });
  revalidatePath("/admin/taxonomy");
  backTo("/admin/taxonomy", { ok: true });
}

export async function toggleAmenityAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const id = text(formData, "id") ?? "";
  const amenity = await db.amenity.findUnique({ where: { id }, select: { id: true, name: true, isActive: true } });
  if (!amenity) backTo("/admin/taxonomy", { ok: false, error: "Not found." });

  await db.amenity.update({ where: { id }, data: { isActive: !amenity.isActive } });
  await recordAudit({
    actor: { id: user.id, email: user.email },
    action: amenity.isActive ? "AMENITY_HIDDEN" : "AMENITY_SHOWN",
    entityType: "AMENITY",
    entityId: id,
    summary: `${amenity.isActive ? "Hid" : "Showed"} amenity ${amenity.name}`,
    ip: await clientIp(),
  });
  revalidatePath("/admin/taxonomy");
  backTo("/admin/taxonomy", { ok: true });
}

export async function updatePropertyTypeAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const id = text(formData, "id") ?? "";
  const name = text(formData, "name")?.trim() ?? "";
  if (name.length < 2) backTo("/admin/taxonomy", { ok: false, error: "Write a type name." });

  const before = await db.propertyType.findUnique({ where: { id }, select: { name: true } });
  if (!before) backTo("/admin/taxonomy", { ok: false, error: "Not found." });

  await db.propertyType.update({ where: { id }, data: { name } });
  await recordAudit({
    actor: { id: user.id, email: user.email },
    action: "PROPERTY_TYPE_RENAMED",
    entityType: "PROPERTY_TYPE",
    entityId: id,
    summary: `Renamed property type ${before.name} to ${name}`,
    ip: await clientIp(),
  });
  revalidatePath("/admin/taxonomy");
  backTo("/admin/taxonomy", { ok: true });
}

/** A new city brings its own localities later. The launch city is not the only one forever. */
export async function addCityAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const name = text(formData, "name")?.trim() ?? "";
  const state = text(formData, "state")?.trim() ?? "";
  if (name.length < 2) backTo("/admin/taxonomy", { ok: false, error: "Write a city name." });
  if (state.length < 2) backTo("/admin/taxonomy", { ok: false, error: "Write the state name." });

  const slug = slugify(name);
  const existing = await db.city.findFirst({
    where: { OR: [{ slug }, { name }] },
    select: { id: true },
  });
  if (existing) backTo("/admin/taxonomy", { ok: false, error: "That city already exists." });

  const created = await db.city.create({ data: { name, state, slug } });
  await recordAudit({
    actor: { id: user.id, email: user.email },
    action: "CITY_ADDED",
    entityType: "CITY",
    entityId: created.id,
    summary: `Added city ${name}, ${state}`,
    ip: await clientIp(),
  });
  revalidatePath("/admin/taxonomy");
  backTo("/admin/taxonomy", { ok: true });
}

/** Moves a property type one place up or down in the form and filter order. */
export async function movePropertyTypeAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const id = text(formData, "id") ?? "";
  const direction = text(formData, "direction");
  if (direction !== "up" && direction !== "down") {
    backTo("/admin/taxonomy", { ok: false, error: "Unknown move." });
  }

  const types = await db.propertyType.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true },
  });
  const index = types.findIndex((type) => type.id === id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0) backTo("/admin/taxonomy", { ok: false, error: "Not found." });
  if (target < 0 || target >= types.length) {
    backTo("/admin/taxonomy", { ok: false, error: `That type is already ${direction === "up" ? "first" : "last"}.` });
  }

  const ordered = [...types];
  [ordered[index], ordered[target]] = [ordered[target], ordered[index]];

  // Rewrite the whole order in steps of ten, so equal old values cannot block a move.
  await db.$transaction(
    ordered.map((type, position) =>
      db.propertyType.update({ where: { id: type.id }, data: { sortOrder: (position + 1) * 10 } }),
    ),
  );

  await recordAudit({
    actor: { id: user.id, email: user.email },
    action: "PROPERTY_TYPE_REORDERED",
    entityType: "PROPERTY_TYPE",
    entityId: id,
    summary: `Moved property type ${types[index].name} ${direction}`,
    ip: await clientIp(),
  });
  revalidatePath("/admin/taxonomy");
  backTo("/admin/taxonomy", { ok: true });
}
