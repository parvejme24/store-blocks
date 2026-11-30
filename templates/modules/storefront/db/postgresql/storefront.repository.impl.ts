import { and, eq, sql } from "drizzle-orm";
import { db } from "../../db/connection.js";
import { contactMessages, newsletterSubscribers, landingPages } from "./storefront.schema.js";
import type { StorefrontRepository } from "./storefront.repository.js";
const toLanding = (row: typeof landingPages.$inferSelect) => ({ content: row.draft, published: row.published, revision: row.revision });
export const storefrontRepository: StorefrontRepository = {
  async getLanding(id) {
    const rows = await db.select().from(landingPages).where(eq(landingPages.id, id)).limit(1);
    return rows[0] ? toLanding(rows[0]) : null;
  },
  async saveLanding(id, content, revision) {
    if (revision === 0) {
      const rows = await db.insert(landingPages).values({ id, draft: content }).onConflictDoNothing().returning();
      return rows[0] ? toLanding(rows[0]) : null;
    }
    const rows = await db.update(landingPages).set({ draft: content, revision: revision + 1, updatedAt: new Date() }).where(and(eq(landingPages.id, id), eq(landingPages.revision, revision))).returning();
    return rows[0] ? toLanding(rows[0]) : null;
  },
  async publishLanding(id, revision) {
    const rows = await db.update(landingPages).set({ published: sql`${landingPages.draft}`, revision: revision + 1, updatedAt: new Date() }).where(and(eq(landingPages.id, id), eq(landingPages.revision, revision))).returning();
    return rows[0] ? toLanding(rows[0]) : null;
  },
  async saveMessage(input) {
    const rows = await db.insert(contactMessages).values(input).returning({ id: contactMessages.id });
    return rows[0]!.id;
  },
  async subscribe(email) {
    await db.insert(newsletterSubscribers).values({ email }).onConflictDoNothing();
  }
};
