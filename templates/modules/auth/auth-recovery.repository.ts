export type RecoveryRequest = { email: string; codeHash: string; expiresAt: Date; requestedAt: Date };

export interface RecoveryRepository {
  issue(input: RecoveryRequest): Promise<boolean>;
  revoke(email: string, codeHash: string): Promise<void>;
  verify(email: string, codeHash: string, tokenHash: string, now: Date, tokenExpiresAt: Date): Promise<boolean>;
  reset(email: string, tokenHash: string, passwordHash: string, now: Date): Promise<boolean>;
}
