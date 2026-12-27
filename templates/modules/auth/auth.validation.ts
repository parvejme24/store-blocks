import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
  phone: z.string().optional()
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  password: z.string().min(1, "Password is required")
});

export type LoginInput = z.infer<typeof loginSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().optional()
});

export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthUser {
  credentialsChangedAt?: Date | null;
  id: string;
  name: string;
  email: string;
  role: "customer" | "admin";
  emailVerified?: boolean;
}

export interface AuthResponse {
  user: AuthUser;
  tokens: {
    accessToken: string;
  };
}


export const forgotPasswordSchema = z.object({ email: z.string().trim().toLowerCase().email().max(254) });
export const verifyOtpSchema = forgotPasswordSchema.extend({ code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code") });
export const resetPasswordSchema = forgotPasswordSchema.extend({ resetToken: z.string().regex(/^[a-f0-9]{64}$/), password: z.string().min(8).max(72) });
export const requestEmailVerificationSchema = z.object({ email: z.string().trim().toLowerCase().email().max(254) });
export const verifyEmailSchema = requestEmailVerificationSchema.extend({
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
  verificationToken: z.string().min(16)
});
