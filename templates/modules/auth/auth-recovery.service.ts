import { createHmac, randomInt, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { AppError } from "../../shared/errors.js";
import type { UserRepository } from "../users/users.repository.js";
import type { RecoveryRepository } from "./auth-recovery.repository.js";

export const OTP_SECONDS = 30;
export class RecoveryService {
  constructor(
    private readonly users: UserRepository,
    private readonly repository: RecoveryRepository,
    private readonly deliver: (email: string, code: string) => Promise<void>,
    private readonly secret: string,
    private readonly clock = () => new Date()
  ) {}

  private hash(value: string): string {
    return createHmac("sha256", this.secret).update(value).digest("hex");
  }

  async request(email: string): Promise<{ expiresIn: number; message: string }> {
    const response = { expiresIn: OTP_SECONDS, message: "If an active account exists, a verification code will be sent." };
    const user = await this.users.findByEmail(email);
    if (!user?.isActive) return response;
    const code = String(randomInt(100000, 1000000));
    const now = this.clock();
    const codeHash = this.hash(`${email}:${code}`);
    const issued = await this.repository.issue({ email, codeHash, requestedAt: now, expiresAt: new Date(now.getTime() + OTP_SECONDS * 1000) });
    if (!issued) return response;
    try {
      await this.deliver(email, code);
    } catch (error) {
      await this.repository.revoke(email, codeHash);
      throw error;
    }
    return response;
  }

  async verify(email: string, code: string): Promise<{ resetToken: string }> {
    const resetToken = randomBytes(32).toString("hex");
    const now = this.clock();
    const verified = await this.repository.verify(email, this.hash(`${email}:${code}`), this.hash(resetToken), now, new Date(now.getTime() + 10 * 60 * 1000));
    if (!verified) throw new AppError("INVALID_OTP", "The code is invalid or expired. Request a new code.", 400);
    return { resetToken };
  }

  async reset(email: string, resetToken: string, password: string): Promise<void> {
    const passwordHash = await bcrypt.hash(password, 12);
    const updated = await this.repository.reset(email, this.hash(resetToken), passwordHash, this.clock());
    if (!updated) throw new AppError("INVALID_RESET_TOKEN", "Your reset session has expired. Request a new code.", 400);
  }
}
