import "dotenv/config";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

/** Makes one owner and one live listing for the browser tests. */
export default async function globalSetup() {
  const db = new PrismaClient();
  try {
    const stamp = Date.now();
    const password = "correct-horse-42";
    const passwordHash = await bcrypt.hash(password, 10);

    const city = await db.city.upsert({
      where: { name: "Pune" },
      update: {},
      create: { name: "Pune", slug: "pune", state: "Maharashtra" },
    });
    const locality = await db.locality.upsert({
      where: { cityId_slug: { cityId: city.id, slug: "kothrud" } },
      update: { name: "Kothrud" },
      create: { name: "Kothrud", slug: "kothrud", cityId: city.id },
    });
    const propertyType = await db.propertyType.upsert({
      where: { slug: "apartment" },
      update: {},
      create: { name: "Apartment", slug: "apartment", residential: true },
    });

    const user = await db.user.create({
      data: {
        name: "E2E Owner",
        email: `e2e-owner-${stamp}@example.com`,
        passwordHash,
        role: "OWNER",
        emailVerifiedAt: new Date(),
      },
    });

    const title = `E2E test home in Kothrud ${stamp}`;
    const listing = await db.listing.create({
      data: {
        ownerId: user.id,
        transactionType: "BUY",
        propertyTypeId: propertyType.id,
        cityId: city.id,
        localityId: locality.id,
        title,
        description:
          "A quiet two bedroom flat used by the end-to-end browser tests. It is deleted after the run.",
        price: 8_500_000,
        areaValue: 950,
        areaType: "CARPET",
        areaUnit: "SQ_FT",
        bedrooms: 2,
        bathrooms: 2,
        status: "PUBLISHED",
        publishedAt: new Date(),
        expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      },
    });

    const dir = path.join(process.cwd(), "tests", "e2e");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      path.join(dir, ".fixtures.json"),
      JSON.stringify({
        userId: user.id,
        userEmail: user.email,
        password,
        listingId: listing.id,
        listingTitle: title,
      }),
    );
  } finally {
    await db.$disconnect();
  }
}
