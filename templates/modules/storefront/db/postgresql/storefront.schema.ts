import type { LandingContent } from "./landing-content.schema.js";
import { pgTable, uuid, text, timestamp, integer, jsonb } from "drizzle-orm/pg-core";
export const contactMessages = pgTable("contact_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow()
});
export const newsletterSubscribers = pgTable("newsletter_subscribers", {
  email: text("email").primaryKey(),
  subscribedAt: timestamp("subscribed_at").notNull().defaultNow()
});

export const landingPages = pgTable("landing_pages", {
  id: text("id").primaryKey(),
  draft: jsonb("draft").$type<LandingContent>().notNull(),
  published: jsonb("published").$type<LandingContent>(),
  revision: integer("revision").notNull().default(1),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});
