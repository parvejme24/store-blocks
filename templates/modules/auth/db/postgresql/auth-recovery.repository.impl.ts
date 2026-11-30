import { and, eq, gt, lt, lte, ne, sql } from "drizzle-orm";
import { db } from "../../db/connection.js";
import { users } from "../users/users.schema.js";
import { passwordRecoveries as recoveries } from "./auth-recovery.schema.js";
import type { RecoveryRepository, RecoveryRequest } from "./auth-recovery.repository.js";

export const recoveryRepository: RecoveryRepository = {
  async issue(input: RecoveryRequest) {
    const rows = await db.insert(recoveries).values(input).onConflictDoUpdate({
      target: recoveries.email,
      set: { ...input, attempts: 0, tokenHash: null, tokenExpiresAt: null },
      setWhere: lte(recoveries.requestedAt, new Date(input.requestedAt.getTime() - 30000))
    }).returning({ email: recoveries.email });
    return rows.length > 0;
  },
  async revoke(email, codeHash) {
    await db.delete(recoveries).where(and(eq(recoveries.email, email), eq(recoveries.codeHash, codeHash)));
  },
  async verify(email, codeHash, tokenHash, now, tokenExpiresAt) {
    const valid = and(eq(recoveries.email, email), gt(recoveries.expiresAt, now), lt(recoveries.attempts, 5));
    const rows = await db.update(recoveries).set({ codeHash: null, tokenHash, tokenExpiresAt })
      .where(and(valid, eq(recoveries.codeHash, codeHash))).returning({ email: recoveries.email });
    if (rows.length) return true;
    await db.update(recoveries).set({ attempts: sql`${recoveries.attempts} + 1` })
      .where(and(valid, ne(recoveries.codeHash, codeHash)));
    return false;
  },
  async reset(email, tokenHash, passwordHash, now) {
    return db.transaction(async (tx) => {
      const tokens = await tx.delete(recoveries).where(and(eq(recoveries.email, email), eq(recoveries.tokenHash, tokenHash), gt(recoveries.tokenExpiresAt, now))).returning({ email: recoveries.email });
      if (!tokens.length) return false;
      const rows = await tx.update(users).set({ passwordHash, updatedAt: now, credentialsChangedAt: now })
        .where(and(eq(users.email, email), eq(users.isActive, true))).returning({ id: users.id });
      return rows.length > 0;
    });
  }
};
