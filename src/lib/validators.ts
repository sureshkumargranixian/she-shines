import { z } from "zod";
import {
  checkCompanyName, checkContactNumber, checkEmail, checkGstin, checkMobile, checkName, checkPincode, checkState, checkText, checkWebsite,
  cleanGstin, cleanMobile, normalizeWebsite,
} from "./india";

/** Turns a shared checker (returns "" when fine) into a zod string field. */
export const rule = (check: (v: string) => string) =>
  z.string().trim().superRefine((v, ctx) => {
    const msg = check(v);
    if (msg) ctx.addIssue({ code: "custom", message: msg });
  });
const optionalText = (max: number) => z.string().trim().max(max).refine((v) => !/[<>{}]/.test(v), "Can't contain < > { }").optional().nullable();

export const AddressSchema = z.object({
  label: z.string().trim().max(30).optional().nullable(),
  fullName: rule((v) => checkName(v, "full name")),
  phone: rule(checkMobile).transform(cleanMobile),
  house: rule((v) => checkText(v, "house / door number", 1, 80)),
  street: rule((v) => checkText(v, "street", 2, 120)),
  area: rule((v) => checkText(v, "area / locality", 2, 120)),
  city: rule((v) => checkText(v, "city", 2, 60)),
  district: rule((v) => checkText(v, "district", 2, 60)),
  state: rule(checkState),
  pincode: rule(checkPincode),
  landmark: optionalText(120),
  isDefault: z.boolean().optional(),
});
export type AddressInput = z.infer<typeof AddressSchema>;

/** Bill-to details on an order. GSTIN is optional and must belong to the billing state. */
export const BillingSchema = z
  .object({
    name: rule((v) => checkName(v, "billing name")),
    phone: rule(checkMobile).transform(cleanMobile),
    address: rule((v) => checkText(v, "billing address", 5, 250)),
    city: rule((v) => checkText(v, "city", 2, 60)),
    state: rule(checkState),
    pincode: rule(checkPincode),
    gstin: z.string().trim().max(20).optional().nullable().transform((v) => (v ? cleanGstin(v) : "")),
    businessName: z.string().trim().max(100).optional().nullable().transform((v) => v || ""),
  })
  .superRefine((b, ctx) => {
    const g = checkGstin(b.gstin, { state: b.state });
    if (g) ctx.addIssue({ code: "custom", path: ["gstin"], message: g });
    if (b.businessName) {
      const n = checkCompanyName(b.businessName);
      if (n) ctx.addIssue({ code: "custom", path: ["businessName"], message: n.replace("company", "business") });
    }
  });
export type BillingInput = z.infer<typeof BillingSchema>;

/** The seller's company profile, printed on every invoice. */
export const CompanySchema = z
  .object({
    name: rule(checkCompanyName),
    legalName: z.string().trim().max(100).optional().transform((v) => v || ""),
    addressLine1: rule((v) => checkText(v, "address line 1", 3, 120)),
    addressLine2: optionalText(120).transform((v) => v || ""),
    city: rule((v) => checkText(v, "city", 2, 60)),
    district: rule((v) => checkText(v, "district", 2, 60)),
    state: rule(checkState),
    pincode: rule(checkPincode),
    phone: rule(checkContactNumber),
    email: rule((v) => checkEmail(v)).transform((v) => v.toLowerCase()),
    gstin: z.string().trim().max(20).optional().transform((v) => (v ? cleanGstin(v) : "")),
    website: rule((v) => checkWebsite(v)).transform(normalizeWebsite),
  })
  .superRefine((c, ctx) => {
    const g = checkGstin(c.gstin, { state: c.state });
    if (g) ctx.addIssue({ code: "custom", path: ["gstin"], message: g });
    if (c.legalName) {
      const n = checkCompanyName(c.legalName);
      if (n) ctx.addIssue({ code: "custom", path: ["legalName"], message: n.replace("company name", "legal name") });
    }
  });
export type CompanyInput = z.infer<typeof CompanySchema>;
