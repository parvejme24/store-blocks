import { z } from "zod";

export const landingOrderSchema = z.object({
  productId: z.string().min(1, "Product ID is required"),
  quantity: z.number().int().min(1).max(99).default(1),
  name: z.string().min(2, "Full name is required"),
  phone: z.string().min(7, "Valid phone number is required"),
  address: z.string().min(5, "Delivery address is required"),
  city: z.string().min(2, "City / district is required").default("Dhaka"),
  notes: z.string().max(500).optional()
});

export type LandingOrderInput = z.infer<typeof landingOrderSchema>;
