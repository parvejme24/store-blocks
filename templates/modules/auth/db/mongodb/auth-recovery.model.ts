import mongoose, { Schema } from "mongoose";
const recoverySchema = new Schema({
  email: { type: String, required: true, unique: true },
  codeHash: String,
  expiresAt: { type: Date, required: true },
  requestedAt: { type: Date, required: true },
  attempts: { type: Number, default: 0 },
  tokenHash: String,
  tokenExpiresAt: Date
});
export const RecoveryModel: mongoose.Model<mongoose.InferSchemaType<typeof recoverySchema>> = mongoose.models.PasswordRecovery || mongoose.model("PasswordRecovery", recoverySchema);
