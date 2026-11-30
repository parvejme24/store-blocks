import { pgTable, text, integer, timestamp } from "drizzle-orm/pg-core";
export const passwordRecoveries = pgTable("password_recoveries", {
  email: text("email").primaryKey(),
  codeHash: text("code_hash"),
  expiresAt: timestamp("expires_at").notNull(),
  requestedAt: timestamp("requested_at").notNull(),
  attempts: integer("attempts").notNull().default(0),
  tokenHash: text("token_hash"),
  tokenExpiresAt: timestamp("token_expires_at")
});
