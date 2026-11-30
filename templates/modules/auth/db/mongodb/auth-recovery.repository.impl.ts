import mongoose from "mongoose";
import { UserModel } from "../users/users.model.js";
import { RecoveryModel } from "./auth-recovery.model.js";
import type { RecoveryRepository } from "./auth-recovery.repository.js";

export const recoveryRepository: RecoveryRepository = {
  async issue(input) {
    try {
      const doc = await RecoveryModel.findOneAndUpdate({ email: input.email, requestedAt: { $lte: new Date(input.requestedAt.getTime() - 30000) } },
        { $set: { ...input, attempts: 0 }, $unset: { tokenHash: 1, tokenExpiresAt: 1 } }, { upsert: true, new: true });
      return Boolean(doc);
    } catch (error) {
      if ((error as { code?: number }).code === 11000) return false;
      throw error;
    }
  },
  async revoke(email, codeHash) { await RecoveryModel.deleteOne({ email, codeHash }); },
  async verify(email, codeHash, tokenHash, now, tokenExpiresAt) {
    const valid = { email, expiresAt: { $gt: now }, attempts: { $lt: 5 } };
    const doc = await RecoveryModel.findOneAndUpdate({ ...valid, codeHash }, { $set: { tokenHash, tokenExpiresAt }, $unset: { codeHash: 1 } }, { new: true });
    if (doc) return true;
    await RecoveryModel.updateOne({ ...valid, codeHash: { $exists: true, $ne: codeHash } }, { $inc: { attempts: 1 } });
    return false;
  },
  async reset(email, tokenHash, passwordHash, now) {
    const session = await mongoose.startSession();
    try {
      let updated = false;
      await session.withTransaction(async () => {
        const token = await RecoveryModel.findOneAndDelete({ email, tokenHash, tokenExpiresAt: { $gt: now } }, { session });
        if (!token) return;
        const result = await UserModel.updateOne({ email, isActive: true }, { $set: { passwordHash, credentialsChangedAt: now } }, { session });
        updated = result.modifiedCount > 0;
      });
      return updated;
    } finally { await session.endSession(); }
  }
};
