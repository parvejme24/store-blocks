import path from "node:path";
import fs from "node:fs";
import { drizzle, NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";

const { Pool } = pg;

export let pool: pg.Pool;
export let db: NodePgDatabase;

export async function connectDatabase(): Promise<void> {
  const connectionString = env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is required to connect to PostgreSQL");
  }

  pool = new Pool({
    connectionString,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000
  });

  pool.on("error", (err) => {
    logger.error({ err }, "Unexpected error on idle PostgreSQL client");
  });

  // Verify connection
  const client = await pool.connect();
  client.release();
  logger.info("PostgreSQL connection established");

  db = drizzle(pool);

  // Optional auto-migration on startup when AUTO_MIGRATE=true
  if (process.env.AUTO_MIGRATE === "true") {
    const migrationsFolder = path.resolve(process.cwd(), "drizzle");
    if (fs.existsSync(migrationsFolder)) {
      logger.info({ migrationsFolder }, "Running PostgreSQL migrations (AUTO_MIGRATE=true)...");
      await migrate(db, { migrationsFolder });
      logger.info("PostgreSQL migrations completed");
    } else {
      logger.warn({ migrationsFolder }, "AUTO_MIGRATE=true set, but no drizzle/ migrations folder was found");
    }
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (pool) {
    await pool.end();
    logger.info("PostgreSQL pool has ended");
  }
}
