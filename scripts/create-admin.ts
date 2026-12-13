/**
 * Creates the first admin, or turns an existing account into an admin.
 * Never done through the sign-up form: the admin role is granted, not chosen (SRS 3).
 *
 *   npm run admin:create -- review@leloghar.example "Review Team"
 *   ADMIN_PASSWORD=choose-one npm run admin:create -- review@leloghar.example "Review Team"
 *
 * After this, the first visit to /admin asks for the authenticator app setup.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/server/auth/password";

async function main() {
  const [email, ...nameParts] = process.argv.slice(2);

  if (!email || !email.includes("@")) {
    console.error('Usage: npm run admin:create -- admin@example.com "Name"');
    process.exit(1);
  }
  const name = nameParts.join(" ").trim() || "Admin";

  const db = new PrismaClient();
  const existing = await db.user.findUnique({ where: { email } });
  const password = process.env.ADMIN_PASSWORD ?? randomBytes(9).toString("base64url");

  if (existing) {
    await db.user.update({
      where: { id: existing.id },
      data: {
        role: "ADMIN",
        status: "ACTIVE",
        ...(process.env.ADMIN_PASSWORD ? { passwordHash: await hashPassword(password) } : {}),
      },
    });
    console.log(`Existing account ${email} is now an admin.`);
    if (process.env.ADMIN_PASSWORD) console.log("Password set from ADMIN_PASSWORD.");
    else console.log("Password unchanged.");
  } else {
    await db.user.create({
      data: {
        name,
        email,
        passwordHash: await hashPassword(password),
        role: "ADMIN",
        emailVerifiedAt: new Date(),
      },
    });
    console.log(`Created admin ${email}.`);
    console.log(`Password: ${password}`);
    console.log("Write this down now. It is not shown again.");
  }

  console.log("\nNext: log in, open /admin, and set up the authenticator app.");
  await db.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  process.exit(1);
});
