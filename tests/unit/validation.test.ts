import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkContactNumber, checkEmail, checkGstin, checkMobile, checkName, checkPincode, checkWebsite, cleanGstin, cleanMobile, gstinCheckDigit, normalizeWebsite, stateCode,
} from "../../src/lib/india";
import { BillingSchema, CompanySchema } from "../../src/lib/validators";

// A published sample GSTIN (Maharashtra) used in GSTN documentation.
const VALID = "27AAPFU0939F1ZV";

test("GSTIN: check digit, format, state code and state match", () => {
  assert.equal(gstinCheckDigit(VALID.slice(0, 14)), "V");
  assert.equal(checkGstin(VALID), "");
  assert.equal(checkGstin(""), "");
  assert.match(checkGstin("", { required: true }), /Enter/);
  assert.match(checkGstin("27AAPFU0939F1ZX"), /typo/);
  assert.match(checkGstin("27AAPFU0939F1Z"), /15 characters/);
  assert.match(checkGstin("99AAPFU0939F1ZV"), /state code/);
  assert.match(checkGstin("27AAPF00939F1ZV"), /doesn't look like/);
  assert.match(checkGstin(VALID, { state: "Tamil Nadu" }), /registered in Maharashtra, not Tamil Nadu/);
  assert.equal(checkGstin(VALID, { state: "Maharashtra" }), "");
  assert.equal(cleanGstin(" 27aapfu0939f1zv "), VALID);
  assert.equal(stateCode("tamil nadu"), "33");
});

test("Mobile, contact number, PIN code", () => {
  assert.equal(checkMobile("98765 43210"), "");
  assert.equal(cleanMobile("+91 98765-43210"), "9876543210");
  assert.equal(cleanMobile("09876543210"), "9876543210");
  assert.match(checkMobile("5876543210"), /start with 6, 7, 8 or 9/);
  assert.match(checkMobile("98765"), /10 digits/);
  assert.equal(checkContactNumber("044 2345 6789"), "");
  assert.equal(checkContactNumber("+91 98765 43210"), "");
  assert.match(checkContactNumber("12345"), /10-digit/);
  assert.match(checkContactNumber("98765abc10"), /digits only/);
  assert.equal(checkPincode("600040"), "");
  assert.match(checkPincode("060040"), /don't start with 0/);
  assert.match(checkPincode("6000"), /6 digits/);
  assert.match(checkPincode("60004a"), /digits only/);
});

test("Name, email, website", () => {
  assert.equal(checkName("Priya S."), "");
  assert.equal(checkName("ப்ரியா"), "");
  assert.match(checkName("P"), /too short/);
  assert.match(checkName("Priya123"), /letters only/);
  assert.match(checkName("<script>"), /letters only/);
  assert.equal(checkEmail("a.b@shop.co.in"), "");
  assert.match(checkEmail("a@b"), /valid email/);
  assert.equal(checkEmail("", false), "");
  assert.equal(checkWebsite("www.sheshines.in"), "");
  assert.match(checkWebsite("not a site"), /valid website/);
  assert.equal(normalizeWebsite("sheshines.in"), "https://sheshines.in");
});

test("Company profile: valid data passes and is normalised; GSTIN must match the state", () => {
  const ok = CompanySchema.parse({
    name: "SHE SHINES", legalName: "", addressLine1: "No. 12, 2nd Avenue", addressLine2: "Anna Nagar", city: "Chennai", district: "Chennai",
    state: "Maharashtra", pincode: "400001", phone: "+91 98765 43210", email: "Billing@SheShines.in", gstin: "27aapfu0939f1zv", website: "sheshines.in",
  });
  assert.equal(ok.gstin, VALID);
  assert.equal(ok.website, "https://sheshines.in");
  assert.equal(ok.email, "billing@sheshines.in");
  const bad = CompanySchema.safeParse({ ...ok, state: "Tamil Nadu" });
  assert.equal(bad.success, false);
  assert.deepEqual(bad.error!.issues[0].path, ["gstin"]);
  assert.equal(CompanySchema.safeParse({ ...ok, pincode: "12" }).success, false);
  assert.equal(CompanySchema.safeParse({ ...ok, email: "x" }).success, false);
});

test("Billing: GSTIN optional; when given it must belong to the billing state", () => {
  const base = { name: "Priya Raman", phone: "9876543210", address: "12B, 2nd Avenue, Anna Nagar", city: "Chennai", state: "Tamil Nadu", pincode: "600040" };
  assert.equal(BillingSchema.parse(base).gstin, "");
  assert.equal(BillingSchema.safeParse({ ...base, gstin: VALID }).success, false);
  assert.equal(BillingSchema.safeParse({ ...base, state: "Maharashtra", gstin: VALID, businessName: "Glow Traders" }).success, true);
  assert.equal(BillingSchema.safeParse({ ...base, phone: "12345" }).success, false);
  assert.equal(BillingSchema.safeParse({ ...base, state: "Atlantis" }).success, false);
});
