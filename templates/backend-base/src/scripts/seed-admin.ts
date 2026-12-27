import bcrypt from "bcryptjs";
import { connectDatabase, disconnectDatabase } from "../db/connection.js";
import { logger } from "../utils/logger.js";
import { userRepository } from "../modules/users/users.repository.impl.js";
import { createUserSchema } from "../modules/users/users.validation.js";

/**
 * Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD. Goes through the users repository,
 * so the same script works with whichever database the project was generated for.
 */
async function main() {
  const adminName = process.env.ADMIN_NAME || "Store Administrator";
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@storeblocks.dev").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "Admin123456!";

  logger.info({ email: adminEmail }, "Starting admin user seed process...");
  await connectDatabase();

  try {
    const existing = await userRepository.findByEmail(adminEmail);
    if (existing) {
      logger.info({ email: adminEmail, id: existing.id }, "Admin user already exists. Skipping creation.");
      return;
    }

    const input = createUserSchema.parse({ name: adminName, email: adminEmail, password: adminPassword, role: "admin", isActive: true });
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    const created = await userRepository.create(input, passwordHash);
    logger.info({ email: adminEmail, id: created.id }, "Admin user created.");

    // Shown once in the terminal of the person running the seed; never logged.
    console.log("\n==================================================");
    console.log(" Admin account created");
    console.log("==================================================");
    console.log(` Email:    ${adminEmail}`);
    console.log(` Password: ${process.env.ADMIN_PASSWORD ? "(the ADMIN_PASSWORD from your .env)" : adminPassword}`);
    console.log(" Role:     admin");
    console.log("==================================================\n");
  } finally {
    await disconnectDatabase();
  }
}

main().catch((err) => {
  logger.error({ err }, "Admin seeding failed");
  process.exit(1);
});
