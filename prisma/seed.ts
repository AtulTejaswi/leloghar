import { site } from "../src/config/site";


/**
 * Seed data: ONE city with real localities, the property types and the amenities.
 * Real names and believable values only. No lorem ipsum.
 */
const localities: { name: string; slug: string }[] = [
  { name: "Kothrud", slug: "kothrud" },
  { name: "Baner", slug: "baner" },
  { name: "Aundh", slug: "aundh" },
  { name: "Wakad", slug: "wakad" },
  { name: "Hinjewadi Phase 1", slug: "hinjewadi-phase-1" },
  { name: "Hinjewadi Phase 2", slug: "hinjewadi-phase-2" },
  { name: "Pimple Saudagar", slug: "pimple-saudagar" },
  { name: "Pimpri", slug: "pimpri" },
  { name: "Nigdi", slug: "nigdi" },
  { name: "Chinchwad", slug: "chinchwad" },
  { name: "Kharadi", slug: "kharadi" },
  { name: "Viman Nagar", slug: "viman-nagar" },
  { name: "Kalyani Nagar", slug: "kalyani-nagar" },
  { name: "Koregaon Park", slug: "koregaon-park" },
  { name: "Hadapsar", slug: "hadapsar" },
  { name: "Magarpatta City", slug: "magarpatta-city" },
  { name: "NIBM Road", slug: "nibm-road" },
  { name: "Kondhwa", slug: "kondhwa" },
  { name: "Warje", slug: "warje" },
  { name: "Karve Nagar", slug: "karve-nagar" },
  { name: "Erandwane", slug: "erandwane" },
  { name: "Deccan Gymkhana", slug: "deccan-gymkhana" },
  { name: "Shivajinagar", slug: "shivajinagar" },
  { name: "Vishrantwadi", slug: "vishrantwadi" },
  { name: "Dhanori", slug: "dhanori" },
];

const propertyTypes = [
  { name: "Apartment", slug: "apartment", residential: true },
  { name: "Independent house", slug: "independent-house", residential: true },
  { name: "Villa", slug: "villa", residential: true },
  { name: "Builder floor", slug: "builder-floor", residential: true },
  { name: "Plot", slug: "plot", residential: true },
  { name: "Office", slug: "office", residential: false },
  { name: "Shop", slug: "shop", residential: false },
];

const amenities: { name: string; category: string }[] = [
  { name: "Lift", category: "building" },
  { name: "Covered parking", category: "building" },
  { name: "Open parking", category: "building" },
  { name: "24x7 security", category: "building" },
  { name: "CCTV", category: "building" },
  { name: "Power backup", category: "building" },
  { name: "Water supply 24x7", category: "building" },
  { name: "Gas pipeline", category: "building" },
  { name: "Fire safety", category: "building" },
  { name: "Visitor parking", category: "building" },
  { name: "Gym", category: "society" },
  { name: "Swimming pool", category: "society" },
  { name: "Clubhouse", category: "society" },
  { name: "Children's play area", category: "society" },
  { name: "Garden", category: "society" },
  { name: "Jogging track", category: "society" },
  { name: "Community hall", category: "society" },
  { name: "Rain water harvesting", category: "society" },
  { name: "Sewage treatment plant", category: "society" },
  { name: "Intercom", category: "society" },
  { name: "Lift for goods", category: "building" },
  { name: "Vaastu compliant", category: "flat" },
  { name: "Modular kitchen", category: "flat" },
  { name: "Wardrobes", category: "flat" },
  { name: "Air conditioning", category: "flat" },
  { name: "Geysers", category: "flat" },
  { name: "Balcony", category: "flat" },
  { name: "Servant room", category: "flat" },
  { name: "Study room", category: "flat" },
  { name: "Pooja room", category: "flat" },
];

async function main() {
  const { PrismaClient } = await import("@prisma/client");
  const db = new PrismaClient();

  const city = await db.city.upsert({
    where: { name: site.city },
    update: {},
    create: { name: site.city, slug: site.city.toLowerCase(), state: "Maharashtra" },
  });

  for (const locality of localities) {
    await db.locality.upsert({
      where: { cityId_slug: { cityId: city.id, slug: locality.slug } },
      update: { name: locality.name },
      create: { name: locality.name, slug: locality.slug, cityId: city.id },
    });
  }

  for (const [index, type] of propertyTypes.entries()) {
    await db.propertyType.upsert({
      where: { slug: type.slug },
      update: { name: type.name, sortOrder: index, residential: type.residential },
      create: { ...type, sortOrder: index },
    });
  }

  for (const [index, amenity] of amenities.entries()) {
    await db.amenity.upsert({
      where: { slug: amenity.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") },
      update: { name: amenity.name, category: amenity.category, sortOrder: index },
      create: {
        name: amenity.name,
        slug: amenity.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        category: amenity.category,
        sortOrder: index,
      },
    });
  }

  // One paid plan so the checkout screen works after a fresh seed.
  await db.plan.upsert({
    where: { name: "Featured listing" },
    update: {
      description: "Top placement in search with a Sponsored label for 30 days.",
      pricePaise: 49900,
      billingCycle: "MONTHLY",
      feature: "FEATURED_LISTING",
      sortOrder: 1,
      isActive: true,
    },
    create: {
      name: "Featured listing",
      description: "Top placement in search with a Sponsored label for 30 days.",
      pricePaise: 49900,
      billingCycle: "MONTHLY",
      feature: "FEATURED_LISTING",
      sortOrder: 1,
      isActive: true,
    },
  });

  // A couple of user reports, so the admin queue is not empty while you learn the screens.
  // Only added when a live listing and a second account exist.
  const reportedListing = await db.listing.findFirst({
    where: { status: "PUBLISHED" },
    select: { id: true, ownerId: true },
  });
  const reporter = reportedListing
    ? await db.user.findFirst({ where: { id: { not: reportedListing.ownerId } }, select: { id: true } })
    : null;

  if (reportedListing && reporter && (await db.report.count()) === 0) {
    await db.report.createMany({
      data: [
        {
          listingId: reportedListing.id,
          reporterId: reporter.id,
          reason: "WRONG_INFO",
          comment: "The rent on the page is 25,000 but the owner asked for 32,000 on the phone.",
        },
        {
          listingId: reportedListing.id,
          reporterId: reporter.id,
          reason: "ALREADY_SOLD",
          comment: "The society board says this flat is sold.",
        },
      ],
    });
  }

  console.log(
    `Seeded ${site.city}: ${localities.length} localities, ${propertyTypes.length} property types, ${amenities.length} amenities.`,
  );
  await db.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
