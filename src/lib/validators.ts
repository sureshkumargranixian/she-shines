import { z } from "zod";

export const AddressSchema = z.object({
  label: z.string().trim().max(30).optional().nullable(),
  fullName: z.string().trim().min(2, "Enter the full name").max(80),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
  house: z.string().trim().min(1, "Enter house / door number").max(80),
  street: z.string().trim().min(2, "Enter street").max(120),
  area: z.string().trim().min(2, "Enter area / locality").max(120),
  city: z.string().trim().min(2, "Enter city").max(60),
  district: z.string().trim().min(2, "Enter district").max(60),
  state: z.string().trim().min(2, "Enter state").max(60),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit PIN code"),
  landmark: z.string().trim().max(120).optional().nullable(),
  isDefault: z.boolean().optional(),
});
export type AddressInput = z.infer<typeof AddressSchema>;
