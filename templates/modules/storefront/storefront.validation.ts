import { z } from "zod";
export const contactMessageSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().email().max(254),
  subject: z.enum(["order", "product", "returns", "wholesale", "other"]),
  message: z.string().trim().min(10).max(1000)
});
export const subscribeSchema = z.object({ email: z.string().trim().toLowerCase().email().max(254) });
export type ContactMessage = z.infer<typeof contactMessageSchema>;
