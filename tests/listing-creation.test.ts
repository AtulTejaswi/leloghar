import { beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { createTestAmenities } from "./setup";
import { saveListingAction, submitListingAction } from "@/app/actions/listings";

let testOwnerId = "";
vi.mock("@/server/auth/session", async () => ({
  getCurrentUser: async () => ({
    id: testOwnerId,
    role: "OWNER",
    name: "Test",
  }),
  beginSession: async () => {},
  clearSession: async () => {},
}));

vi.mock("next/headers", async () => ({
  cookies: () => ({
    get: () => ({ value: "mocked" }),
  }),
}));

// Mock next revalidatePath for test environment
vi.mock("next/cache", () => ({
  revalidatePath: async () => {},
}));

// redirect() throws in Next.js; here it should simply stop the action.
vi.mock("next/navigation", () => ({
  redirect: () => undefined,
  notFound: () => undefined,
}));

async function makeListing(ownerId: string, status: "DRAFT" | "PENDING_REVIEW" = "DRAFT") {
  return db.listing.create({
    data: {
      ownerId,
      transactionType: "BUY",
      title: "3 BHK apartment with covered parking and a lift",
      description: "A quiet flat close to the market and the school, with covered parking and a lift.",
      price: 12500000,
      areaValue: 1240,
      areaType: "CARPET",
      areaUnit: "SQ_FT",
      status,
    },
  });
}

function buildFormData(listingId: string, ids: { propertyTypeId: string; localityId: string; cityId: string }) {
  const fd = new FormData();
  fd.append("listingId", listingId);
  fd.append("transactionType", "BUY");
  fd.append("propertyTypeId", ids.propertyTypeId);
  fd.append("cityId", ids.cityId);
  fd.append("localityId", ids.localityId);
  fd.append("society", "");
  fd.append("title", "3 BHK apartment with covered parking and a lift");
  fd.append("description", "A quiet flat close to the market and the school, with covered parking and a lift.");
  fd.append("price", "12500000");
  fd.append("pricePeriod", "MONTH");
  fd.append("deposit", "");
  fd.append("maintenance", "");
  fd.append("maintenanceIncluded", "false");
  fd.append("negotiable", "false");
  fd.append("areaValue", "1240");
  fd.append("areaType", "CARPET");
  fd.append("areaUnit", "SQ_FT");
  fd.append("bedrooms", "3");
  fd.append("bathrooms", "2");
  fd.append("balconies", "1");
  fd.append("floor", "");
  fd.append("totalFloors", "");
  fd.append("furnishing", "");
  fd.append("facing", "");
  fd.append("availableFrom", "");
  fd.append("possessionStatus", "");
  fd.append("ageYears", "0");
  return fd;
}

describe("listing creation workflow", () => {
  beforeAll(async () => {
    await createTestAmenities();
  });

  it("saves a draft and submits it for review", async () => {
    const stamp = Date.now();
    const owner = await db.user.create({
      data: {
        name: "Test Owner",
        email: `test-${stamp}@example.com`,
        passwordHash: "hash",
        role: "OWNER",
      },
    });
    testOwnerId = owner.id;

    const city = await db.city.create({
      data: { name: `Test City ${stamp}`, slug: `test-city-${stamp}`, state: "Maharashtra" },
    });
    const locality = await db.locality.create({
      data: { name: "Test Locality", slug: `test-locality-${stamp}`, cityId: city.id },
    });
    const propertyType = await db.propertyType.create({
      data: { name: `Test Apartment ${stamp}`, slug: `test-apartment-${stamp}`, residential: true },
    });

    const listing = await makeListing(owner.id, "DRAFT");
    await db.listingPhoto.create({
      data: {
        listingId: listing.id,
        storageKey: `listings/${listing.id}/test-photo`,
        width: 1200,
        height: 900,
        sizeBytes: 100000,
        sortOrder: 0,
      },
    });

    const fd = buildFormData(listing.id, {
      propertyTypeId: propertyType.id,
      localityId: locality.id,
      cityId: city.id,
    });

    // Save draft
    const saveResult = await saveListingAction({}, fd);
    expect(saveResult.ok).toBe(true);
    expect(saveResult.status).toBe("DRAFT");
    expect(saveResult.problems).toEqual([]);

    // Submit for review
    await submitListingAction({}, fd);
    const after = await db.listing.findUniqueOrThrow({ where: { id: listing.id } });
    expect(after.status).toBe("PENDING_REVIEW");
  });
});
