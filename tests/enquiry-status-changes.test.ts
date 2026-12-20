import { describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { updateEnquiryStatusAction } from "@/app/actions/leads";

let testProviderId = "";
vi.mock("@/server/auth/session", () => ({
  getCurrentUser: async () => ({ id: testProviderId, role: "OWNER", name: "Test Provider" }),
  beginSession: async () => {},
  clearSession: async () => {},
}));

vi.mock("next/cache", () => ({
  revalidatePath: () => {},
}));

async function makeListing(ownerId: string, status: "PUBLISHED" = "PUBLISHED") {
  return db.listing.create({
    data: {
      ownerId,
      transactionType: "BUY",
      title: "3 BHK apartment with parking",
      description: "A quiet flat close to the market and the school, with covered parking and a lift.",
      price: 12500000,
      areaValue: 1240,
      areaType: "CARPET",
      areaUnit: "SQ_FT",
      status,
    },
  });
}

describe("enquiry status change workflow", () => {
  it("updates enquiry status when called by the provider", async () => {
    const provider = await db.user.create({
      data: {
        name: "Test Provider",
        email: `test-prov-${Date.now()}@example.com`,
        passwordHash: "hash",
        role: "OWNER",
      },
    });
    testProviderId = provider.id;

    const listing = await makeListing(provider.id);

    const seeker = await db.user.create({
      data: {
        name: "Test Seeker",
        email: `test-seek-${Date.now()}@example.com`,
        passwordHash: "hash",
        role: "SEEKER",
      },
    });

    const enquiry = await db.enquiry.create({
      data: {
        listingId: listing.id,
        seekerId: seeker.id,
        providerId: provider.id,
        name: "Test Seeker",
        phone: "9876543210",
        message: "I am interested in this home.",
        consent: true,
        status: "New",
      },
    });

    const fd = new FormData();
    fd.append("enquiryId", enquiry.id);
    fd.append("status", "Contacted");

    await updateEnquiryStatusAction(fd);

    const after = await db.enquiry.findUniqueOrThrow({ where: { id: enquiry.id } });
    expect(after.status).toBe("Contacted");
  });
});
