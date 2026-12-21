import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { db } from "@/server/db";
import { createTestUser, unique } from "./setup";
import { normaliseReraNumber, isValidReraNumber, reraNumberSchema } from "@/lib/rera";
import { agentApplicationSchema } from "@/server/auth/validation";
import { listingDraftSchema } from "@/server/listings/schema";
import {
  activePhysicalVerification,
  requestVerificationVisit,
  verificationExpiry,
  VERIFICATION_VALID_MONTHS,
} from "@/server/listings/verification";
import {
  completeVerification,
  declineVerificationRequest,
  reviewAgentApplication,
  revokeVerification,
} from "@/server/admin/moderate";
import { getListingForPage } from "@/server/listings/queries";
import { parseSearchParams, searchListings } from "@/server/listings/search";
import { changeStatus } from "@/server/listings/status";
import {
  availabilityToken,
  confirmAvailabilityToken,
  verifyAvailabilityToken,
} from "@/server/listings/availability";
import {
  AVAILABILITY_GRACE_DAYS,
  runAvailabilityJob,
} from "@/server/jobs/availability";
import { formatMedianResponse, getPosterTrust } from "@/server/listings/poster-trust";
import { flagDescription } from "@/server/listings/moderation";
import { computeDHash, hammingDistance, SIMILAR_PHOTO_DISTANCE } from "@/server/storage/phash";
import { findDuplicatePhotoMatches } from "@/server/admin/duplicates";

const DAY_MS = 24 * 60 * 60 * 1000;

function futureDate(days: number): Date {
  const now = new Date();
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days));
  return new Date(`${day.toISOString().slice(0, 10)}T12:00:00.000Z`);
}

async function ensureCity() {
  const existing = await db.city.findUnique({ where: { name: "Pune" } });
  if (existing) return existing;
  return db.city.create({ data: { name: "Pune", slug: "pune", state: "Maharashtra" } });
}

async function makeFixture() {
  const stamp = unique("p3");
  const city = await ensureCity();
  const locality = await db.locality.create({
    data: {
      cityId: city.id,
      name: `Phase3 Locality ${stamp}`,
      slug: `p3-loc-${stamp}`,
      lat: 18.559,
      lng: 73.7868,
    },
  });
  const propertyType = await db.propertyType.create({
    data: {
      name: `Phase3 Apartment ${stamp}`,
      slug: `p3-apt-${stamp}`,
      category: "RESIDENTIAL",
    },
  });
  const owner = await createTestUser({ role: "OWNER" });
  const admin = await createTestUser({ role: "ADMIN" });
  return { stamp, city, locality, propertyType, owner, admin };
}

function listingData(
  fx: Awaited<ReturnType<typeof makeFixture>>,
  overrides: Partial<{
    title: string;
    description: string;
    reraNumber: string;
    status: "DRAFT" | "PENDING_REVIEW" | "PUBLISHED" | "PAUSED";
    publishedAt: Date | null;
    price: number;
    areaValue: number;
    transactionType: "BUY" | "RENT";
  }> = {},
) {
  return {
    ownerId: fx.owner.id,
    cityId: fx.city.id,
    localityId: fx.locality.id,
    propertyTypeId: fx.propertyType.id,
    title: overrides.title ?? `${fx.stamp} home`,
    description: overrides.description ?? "A bright home in a quiet lane.",
    reraNumber: overrides.reraNumber,
    status: overrides.status ?? "PUBLISHED",
    publishedAt: overrides.publishedAt === undefined ? new Date() : overrides.publishedAt,
    price: overrides.price ?? 8_000_000,
    areaValue: overrides.areaValue ?? 1000,
    areaUnit: "SQ_FT" as const,
    bedrooms: 2,
    bathrooms: 2,
    transactionType: overrides.transactionType ?? "BUY",
  } as const;
}

function actor(user: { id: string; email: string | null }) {
  return { id: user.id, email: user.email };
}

async function makePatternPng(invert: boolean): Promise<Buffer> {
  const width = 90;
  const height = 80;
  const data = Buffer.alloc(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const cx = Math.floor(x / 10);
      const cy = Math.floor(y / 10);
      let value = 20 + ((cx * 13 + cy * 29) % 200);
      if (invert) value = 255 - value;
      data[y * width + x] = value;
    }
  }
  return sharp(data, { raw: { width, height, channels: 1 } }).png().toBuffer();
}

describe("Phase 3: trust and verification", () => {
  it("validates, normalises and screens RERA numbers", () => {
    expect(normaliseReraNumber("  a521-0000 1234 ")).toBe("A52100001234");
    expect(normaliseReraNumber("A52100001234")).toBe("A52100001234");
    expect(normaliseReraNumber("")).toBeNull();
    expect(normaliseReraNumber("12-3456")).toBeNull();
    expect(isValidReraNumber("")).toBe(true);
    expect(isValidReraNumber("A52100001234")).toBe(true);
    expect(isValidReraNumber("not a rera")).toBe(false);

    expect(reraNumberSchema.parse("a521 0000 1234")).toBe("A52100001234");
    expect(reraNumberSchema.safeParse("bad").success).toBe(false);
    expect(reraNumberSchema.parse("")).toBeUndefined();
    expect(listingDraftSchema.shape.reraNumber.safeParse("bad").success).toBe(false);
    expect(listingDraftSchema.shape.reraNumber.parse(" a521-0000 1234 ")).toBe("A52100001234");

    const validAgent = agentApplicationSchema.safeParse({
      agencyName: "Test Agency",
      reraNumber: "A52100001234",
      contactNote: "",
    });
    expect(validAgent.success).toBe(true);
    expect(
      agentApplicationSchema.safeParse({
        agencyName: "Test Agency",
        reraNumber: "123",
        contactNote: "",
      }).success,
    ).toBe(false);
  });

  it("copies an agent's RERA number to the profile on approval", async () => {
    const admin = await createTestUser({ role: "ADMIN" });
    const applicant = await createTestUser({ role: "SEEKER" });
    const stamp = unique("agent");
    const application = await db.agentApplication.create({
      data: {
        userId: applicant.id,
        agencyName: `Test Agency ${stamp}`,
        reraNumber: "A52100001234",
      },
    });

    const result = await reviewAgentApplication({
      actor: actor(admin),
      applicationId: application.id,
      approve: true,
    });
    expect(result.ok).toBe(true);

    const updated = await db.user.findUnique({
      where: { id: applicant.id },
      select: { role: true, agencyName: true, reraNumber: true },
    });
    expect(updated).toEqual({
      role: "AGENT",
      agencyName: `Test Agency ${stamp}`,
      reraNumber: "A52100001234",
    });
  });

  it("handles owner visit requests once, admin decline and completion, public badge and search filter", async () => {
    const fx = await makeFixture();
    const listing = await db.listing.create({ data: listingData(fx) });
    const unverified = await db.listing.create({
      data: listingData(fx, { title: `${fx.stamp} unverified home` }),
    });

    // Request validation: only the owner, a live listing, one open request.
    const badOwner = await createTestUser({ role: "OWNER" });
    expect(
      (
        await requestVerificationVisit({
          listingId: listing.id,
          requestedById: badOwner.id,
          requestedByEmail: badOwner.email,
          preferredDate: futureDate(2),
          slot: "MORNING",
        })
      ).ok,
    ).toBe(false);
    expect(
      (
        await requestVerificationVisit({
          listingId: listing.id,
          requestedById: fx.owner.id,
          requestedByEmail: fx.owner.email,
          preferredDate: new Date(Date.now() - 2 * DAY_MS),
          slot: "MORNING",
        })
      ).ok,
    ).toBe(false);

    const first = await requestVerificationVisit({
      listingId: listing.id,
      requestedById: fx.owner.id,
      requestedByEmail: fx.owner.email,
      preferredDate: futureDate(2),
      slot: "EVENING",
    });
    expect(first.ok).toBe(true);
    if (!first.ok) throw new Error(first.error);

    const duplicate = await requestVerificationVisit({
      listingId: listing.id,
      requestedById: fx.owner.id,
      requestedByEmail: fx.owner.email,
      preferredDate: futureDate(3),
      slot: "MORNING",
    });
    expect(duplicate).toEqual({
      ok: false,
      error: "A visit request for this listing is already open.",
    });
    expect(await db.verificationRequest.count({ where: { listingId: listing.id } })).toBe(1);

    // Admin declines the first request with a note and audit entry.
    const declined = await declineVerificationRequest({
      actor: actor(fx.admin),
      requestId: first.requestId,
      note: "Owner asked to reschedule",
    });
    expect(declined.ok).toBe(true);
    const declinedRow = await db.verificationRequest.findUnique({
      where: { id: first.requestId },
    });
    expect(declinedRow?.status).toBe("DECLINED");
    expect(declinedRow?.adminNote).toBe("Owner asked to reschedule");

    const second = await requestVerificationVisit({
      listingId: listing.id,
      requestedById: fx.owner.id,
      requestedByEmail: fx.owner.email,
      preferredDate: futureDate(4),
      slot: "AFTERNOON",
    });
    expect(second.ok).toBe(true);
    if (!second.ok) throw new Error(second.error);

    // Only an admin can record a physical visit.
    const notAdmin = await completeVerification({
      actor: actor(fx.owner),
      listingId: listing.id,
      requestId: second.requestId,
      verifiedAt: new Date(),
    });
    expect(notAdmin.ok).toBe(false);
    const futureVisit = await completeVerification({
      actor: actor(fx.admin),
      listingId: listing.id,
      requestId: second.requestId,
      verifiedAt: new Date(Date.now() + 3 * DAY_MS),
    });
    expect(futureVisit.ok).toBe(false);

    const verifiedAt = new Date(Date.now() - 60 * 60 * 1000);
    const completed = await completeVerification({
      actor: actor(fx.admin),
      listingId: listing.id,
      requestId: second.requestId,
      verifiedAt,
      visitNotes: "Private: met the owner, saw the flat.",
      evidenceKeys: ["verification/private-photo-1.jpg"],
    });
    expect(completed.ok).toBe(true);

    const requestRow = await db.verificationRequest.findUnique({
      where: { id: second.requestId },
    });
    expect(requestRow?.status).toBe("COMPLETED");
    expect(requestRow?.completedAt).not.toBeNull();

    const stored = await db.listingVerification.findFirst({
      where: { listingId: listing.id, level: "PHYSICALLY" },
    });
    expect(stored).not.toBeNull();
    expect(stored?.visitNotes).toContain("Private");
    expect(stored?.evidence).toEqual({ storageKeys: ["verification/private-photo-1.jpg"] });
    expect(stored?.expiresAt?.getTime()).toBe(verificationExpiry(verifiedAt).getTime());
    const monthDiff =
      (stored!.expiresAt!.getUTCFullYear() - verifiedAt.getUTCFullYear()) * 12 +
      (stored!.expiresAt!.getUTCMonth() - verifiedAt.getUTCMonth());
    expect(monthDiff).toBe(VERIFICATION_VALID_MONTHS);

    // Public queries select only safe columns; notes and evidence stay private.
    const publicListing = await getListingForPage(listing.id);
    expect(publicListing?.verifications).toHaveLength(1);
    expect(publicListing?.verifications[0]).not.toHaveProperty("evidence");
    expect(publicListing?.verifications[0]).not.toHaveProperty("visitNotes");
    expect(publicListing?.verifications[0]).not.toHaveProperty("verifiedById");
    const active = activePhysicalVerification(publicListing?.verifications);
    expect(active?.level).toBe("PHYSICALLY");
    expect(active?.verifiedAt.getTime()).toBe(verifiedAt.getTime());
    expect(activePhysicalVerification(publicListing?.verifications, undefined, "PAUSED")).toBeNull();

    // Verified-only search includes the visited live listing, not the plain one.
    const query = parseSearchParams({
      type: "buy",
      verifiedOnly: "1",
      locality: fx.locality.slug,
    });
    const found = await searchListings(query);
    const ids = found.rows.map((row) => row.id);
    expect(ids).toContain(listing.id);
    expect(ids).not.toContain(unverified.id);
    expect(found.rows[0]?.verifications.some((row) => row.level === "PHYSICALLY")).toBe(true);

    // Active verification cannot be duplicated; admin can revoke it.
    expect(
      (
        await completeVerification({
          actor: actor(fx.admin),
          listingId: listing.id,
          verifiedAt: new Date(),
        })
      ).ok,
    ).toBe(false);
    const revoked = await revokeVerification({
      actor: actor(fx.admin),
      verificationId: stored!.id,
    });
    expect(revoked.ok).toBe(true);
    const afterRevoke = await getListingForPage(listing.id);
    expect(activePhysicalVerification(afterRevoke?.verifications)).toBeNull();
    const foundAfterRevoke = await searchListings(query);
    expect(foundAfterRevoke.rows.map((row) => row.id)).not.toContain(listing.id);

    const audits = await db.auditEvent.findMany({
      where: { entityId: listing.id },
      select: { action: true },
    });
    const actions = audits.map((row) => row.action);
    expect(actions).toContain("VERIFICATION_REQUESTED");
    expect(actions).toContain("VERIFICATION_REQUEST_DECLINED");
    expect(actions).toContain("LISTING_PHYSICALLY_VERIFIED");
    expect(actions).toContain("LISTING_VERIFICATION_REVOKED");
  });

  it("revokes a physical verification and cancels open visits on a material edit", async () => {
    const fx = await makeFixture();
    const listing = await db.listing.create({ data: listingData(fx) });
    const request = await requestVerificationVisit({
      listingId: listing.id,
      requestedById: fx.owner.id,
      requestedByEmail: fx.owner.email,
      preferredDate: futureDate(2),
      slot: "MORNING",
    });
    expect(request.ok).toBe(true);
    if (!request.ok) throw new Error(request.error);
    const completed = await completeVerification({
      actor: actor(fx.admin),
      listingId: listing.id,
      requestId: request.requestId,
      verifiedAt: new Date(),
    });
    expect(completed.ok).toBe(true);

    const openRequest = await requestVerificationVisit({
      listingId: listing.id,
      requestedById: fx.owner.id,
      requestedByEmail: fx.owner.email,
      preferredDate: futureDate(6),
      slot: "EVENING",
    });
    expect(openRequest.ok).toBe(true);

    const moved = await changeStatus({
      listingId: listing.id,
      actorId: fx.owner.id,
      actorRole: "OWNER",
      to: "PENDING_REVIEW",
      materialChange: true,
      asSystem: true,
    });
    expect(moved.ok).toBe(true);
    if (!moved.ok) throw new Error(moved.error);
    expect(moved.status).toBe("PENDING_REVIEW");

    const verification = await db.listingVerification.findFirst({
      where: { listingId: listing.id },
    });
    expect(verification?.expiresAt).not.toBeNull();
    expect(verification!.expiresAt!.getTime()).toBeLessThanOrEqual(Date.now());
    const openRequests = await db.verificationRequest.findMany({
      where: { listingId: listing.id },
      orderBy: { createdAt: "desc" },
      select: { status: true },
    });
    expect(openRequests[0]?.status).toBe("CANCELLED");
    const active = activePhysicalVerification(
      [
        {
          level: "PHYSICALLY" as const,
          verifiedAt: verification!.verifiedAt,
          expiresAt: verification!.expiresAt,
        },
      ],
      undefined,
      moved.status,
    );
    expect(active).toBeNull();
  });

  it("confirms availability by token and auto-pauses after an unanswered second check", async () => {
    const fx = await makeFixture();
    const now = new Date();
    const listing = await db.listing.create({
      data: listingData(fx, {
        title: `${fx.stamp} day20 home`,
        publishedAt: new Date(now.getTime() - 21 * DAY_MS),
      }),
    });

    const day20 = await runAvailabilityJob(now, { listingIds: [listing.id] });
    expect(day20.queued).toBe(1);
    expect(day20.paused).toBe(0);
    const row = await db.emailOutbox.findUnique({
      where: { dedupeKey: `availability-check:${listing.id}:20` },
    });
    expect(row?.kind).toBe("AVAILABILITY_CHECK");
    expect(row?.text).toContain("Is it still available?");
    const token = row?.text.match(/confirm-availability\/(\S+)/)?.[1];
    expect(token).toBeTruthy();
    expect(verifyAvailabilityToken(token!, now)).toBe(listing.id);
    expect(verifyAvailabilityToken(`${token!}x`, now)).toBeNull();
    expect(verifyAvailabilityToken("bad", now)).toBeNull();
    expect(verifyAvailabilityToken(token!, new Date(now.getTime() + 31 * DAY_MS))).toBeNull();

    const confirmed = await confirmAvailabilityToken(token!, now);
    expect(confirmed).toEqual({ ok: true, listingId: listing.id, title: listing.title });
    const updated = await db.listing.findUnique({ where: { id: listing.id } });
    expect(updated?.availabilityConfirmedAt?.getTime()).toBe(now.getTime());

    // Dedupe: a second run does not send the day-20 email again.
    const rerun = await runAvailabilityJob(now, { listingIds: [listing.id] });
    expect(rerun.queued).toBe(0);
    expect(
      await db.emailOutbox.count({
        where: { dedupeKey: `availability-check:${listing.id}:20` },
      }),
    ).toBe(1);

    // Day 40: second unanswered check, then auto-pause after the grace period.
    const listing2 = await db.listing.create({
      data: listingData(fx, {
        title: `${fx.stamp} day40 home`,
        publishedAt: new Date(now.getTime() - 41 * DAY_MS),
      }),
    });
    const day40 = await runAvailabilityJob(now, { listingIds: [listing2.id] });
    expect(day40.queued).toBe(1);
    expect(day40.paused).toBe(0);
    const secondRow = await db.emailOutbox.findUnique({
      where: { dedupeKey: `availability-check:${listing2.id}:40` },
    });
    expect(secondRow?.text).toContain(`no reply within ${AVAILABILITY_GRACE_DAYS} days`);
    const beforeGrace = await runAvailabilityJob(
      new Date(now.getTime() + (AVAILABILITY_GRACE_DAYS - 1) * DAY_MS),
      { listingIds: [listing2.id] },
    );
    expect(beforeGrace.paused).toBe(0);
    expect((await db.listing.findUnique({ where: { id: listing2.id } }))?.status).toBe("PUBLISHED");

    const afterGrace = await runAvailabilityJob(
      new Date(now.getTime() + (AVAILABILITY_GRACE_DAYS + 1) * DAY_MS),
      { listingIds: [listing2.id] },
    );
    expect(afterGrace.paused).toBe(1);
    expect((await db.listing.findUnique({ where: { id: listing2.id } }))?.status).toBe("PAUSED");
    const history = await db.listingStatusHistory.findFirst({
      where: { listingId: listing2.id, toStatus: "PAUSED" },
      orderBy: { createdAt: "desc" },
    });
    expect(history?.actorRole).toBe("SYSTEM");
    expect(history?.reason).toContain("no reply to the availability check");

    // A paused listing cannot be confirmed via an older link.
    const secondToken = secondRow?.text.match(/confirm-availability\/(\S+)/)?.[1];
    expect(secondToken).toBeTruthy();
    const late = await confirmAvailabilityToken(
      secondToken!,
      new Date(now.getTime() + (AVAILABILITY_GRACE_DAYS + 1) * DAY_MS),
    );
    expect(late.ok).toBe(false);

    // Confirming before the grace period prevents the auto-pause.
    const listing3 = await db.listing.create({
      data: listingData(fx, {
        title: `${fx.stamp} confirmed home`,
        publishedAt: new Date(now.getTime() - 41 * DAY_MS),
      }),
    });
    const day40b = await runAvailabilityJob(now, { listingIds: [listing3.id] });
    expect(day40b.queued).toBe(1);
    const row3 = await db.emailOutbox.findUnique({
      where: { dedupeKey: `availability-check:${listing3.id}:40` },
    });
    const token3 = row3?.text.match(/confirm-availability\/(\S+)/)?.[1];
    expect(token3).toBeTruthy();
    const confirm3 = await confirmAvailabilityToken(token3!, new Date());
    expect(confirm3.ok).toBe(true);
    const afterGrace3 = await runAvailabilityJob(
      new Date(now.getTime() + (AVAILABILITY_GRACE_DAYS + 1) * DAY_MS),
      { listingIds: [listing3.id] },
    );
    expect(afterGrace3.paused).toBe(0);
    expect((await db.listing.findUnique({ where: { id: listing3.id } }))?.status).toBe("PUBLISHED");
  });

  it("calculates poster trust from real listing and enquiry records", async () => {
    const fx = await makeFixture();
    const listing = await db.listing.create({ data: listingData(fx) });

    const empty = await getPosterTrust(fx.owner.id);
    expect(empty).not.toBeNull();
    expect(empty?.activeListings).toBe(1);
    expect(empty?.totalEnquiries).toBe(0);
    expect(empty?.respondedEnquiries).toBe(0);
    expect(empty?.responseRate).toBeNull();
    expect(empty?.medianResponseHours).toBeNull();
    expect(empty?.phoneVerified).toBe(false);
    expect(empty?.memberSince).toBeInstanceOf(Date);

    const base = new Date("2026-01-01T00:00:00.000Z");
    const makeEnquiry = (status: "NEW" | "CONTACTED" | "VISIT_PLANNED" | "CLOSED", respondedHours?: number, createdAt = base) =>
      db.enquiry.create({
        data: {
          listingId: listing.id,
          providerId: fx.owner.id,
          name: "Test Seeker",
          phone: "9876543210",
          message: "Is this available?",
          consent: true,
          status,
          createdAt,
          respondedAt:
            respondedHours === undefined
              ? null
              : new Date(createdAt.getTime() + respondedHours * 3_600_000),
        },
      });
    await makeEnquiry("CONTACTED", 2);
    await makeEnquiry("VISIT_PLANNED", 6);
    await makeEnquiry("CLOSED", 4, new Date("2026-01-02T00:00:00.000Z"));
    await makeEnquiry("NEW");

    const trust = await getPosterTrust(fx.owner.id);
    expect(trust?.totalEnquiries).toBe(4);
    expect(trust?.respondedEnquiries).toBe(3);
    expect(trust?.responseRate).toBeCloseTo(0.75, 5);
    expect(trust?.medianResponseHours).toBeCloseTo(4, 5);
    expect(formatMedianResponse(trust?.medianResponseHours ?? null)).toBe("4 hr");
    expect(formatMedianResponse(0.5)).toBe("30 min");
    expect(formatMedianResponse(null)).toBeNull();

    await db.user.update({
      where: { id: fx.owner.id },
      data: { phoneVerifiedAt: new Date() },
    });
    const withPhone = await getPosterTrust(fx.owner.id);
    expect(withPhone?.phoneVerified).toBe(true);

    // A paused listing is not counted as active.
    await db.listing.update({ where: { id: listing.id }, data: { status: "PAUSED" } });
    expect((await getPosterTrust(fx.owner.id))?.activeListings).toBe(0);
  });

  it("flags contact details in descriptions as hints", () => {
    expect(flagDescription("A bright flat near the market.")).toEqual([]);
    const text =
      "Call +91 98765 43210 or 9123456789. Email owner@example.com, see https://example.com/tour and foo.in";
    const flags = flagDescription(text);
    const types = flags.map((flag) => flag.type);
    expect(types.filter((type) => type === "phone").length).toBe(2);
    expect(types.filter((type) => type === "email").length).toBe(1);
    expect(types.filter((type) => type === "url").length).toBe(2);
    expect(flags.some((flag) => flag.value.includes("owner@example.com"))).toBe(true);
    expect(flags.some((flag) => flag.value === "foo.in")).toBe(true);
  });

  it("hashes photos, compares Hamming distance and finds cross-listing duplicate hints", async () => {
    const normal = await makePatternPng(false);
    const inverted = await makePatternPng(true);
    const hashNormal = await computeDHash(normal);
    const hashAgain = await computeDHash(normal);
    const hashInverted = await computeDHash(inverted);

    expect(hashNormal).toMatch(/^[0-9a-f]{16}$/);
    expect(hammingDistance(hashNormal, hashAgain)).toBe(0);
    const distance = hammingDistance(hashNormal, hashInverted);
    expect(distance).not.toBeNull();
    expect(distance!).toBeGreaterThan(SIMILAR_PHOTO_DISTANCE);
    expect(hammingDistance(hashNormal, "not-hex")).toBeNull();

    const fx = await makeFixture();
    const listingA = await db.listing.create({
      data: {
        ...listingData(fx, { title: `${fx.stamp} photo home` }),
        photos: {
          create: [
            {
              storageKey: `test/${fx.stamp}-a.jpg`,
              width: 90,
              height: 80,
              sizeBytes: normal.length,
              perceptualHash: hashNormal,
            },
          ],
        },
      },
      include: { photos: true },
    });
    const listingB = await db.listing.create({
      data: {
        ...listingData(fx, { title: `${fx.stamp} reused photo home` }),
        photos: {
          create: [
            {
              storageKey: `test/${fx.stamp}-b.jpg`,
              width: 90,
              height: 80,
              sizeBytes: normal.length,
              perceptualHash: hashNormal,
            },
          ],
        },
      },
    });
    const listingC = await db.listing.create({
      data: {
        ...listingData(fx, { title: `${fx.stamp} different photo home` }),
        photos: {
          create: [
            {
              storageKey: `test/${fx.stamp}-c.jpg`,
              width: 90,
              height: 80,
              sizeBytes: inverted.length,
              perceptualHash: hashInverted,
            },
          ],
        },
      },
    });

    const matches = await findDuplicatePhotoMatches({
      id: listingA.id,
      photos: listingA.photos,
    });
    expect(matches.map((match) => match.listingId)).toContain(listingB.id);
    expect(matches.map((match) => match.listingId)).not.toContain(listingC.id);
    expect(matches.find((match) => match.listingId === listingB.id)?.distance).toBe(0);

    // A malformed stored hash never matches.
    const malformed = await findDuplicatePhotoMatches({
      id: listingC.id,
      photos: [{ id: "x", perceptualHash: "zzzz" }],
    });
    expect(malformed).toEqual([]);
  });

  it("creates a usable availability token independent of the confirm page", async () => {
    const fx = await makeFixture();
    const now = new Date();
    const listing = await db.listing.create({
      data: listingData(fx, { title: `${fx.stamp} token home` }),
    });
    const token = availabilityToken(listing.id, now);
    expect(verifyAvailabilityToken(token, now)).toBe(listing.id);
    const result = await confirmAvailabilityToken(token, new Date(now.getTime() + 1000));
    expect(result.ok).toBe(true);

    // A non-live listing is refused.
    const paused = await db.listing.create({
      data: listingData(fx, {
        title: `${fx.stamp} paused home`,
        status: "PAUSED",
        publishedAt: null,
      }),
    });
    const pausedResult = await confirmAvailabilityToken(
      availabilityToken(paused.id, now),
      new Date(now.getTime() + 1000),
    );
    expect(pausedResult.ok).toBe(false);
  });
});
