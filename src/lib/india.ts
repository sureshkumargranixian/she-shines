/**
 * Indian business-data rules shared by the browser (live field errors) and the server (zod).
 * Every checker returns an error message, or "" when the value is fine.
 * Keep this file free of server-only imports: client components use it.
 */

/** States and union territories with their GST state codes (first two digits of a GSTIN). */
export const INDIAN_STATES: { name: string; code: string }[] = [
  { name: "Andaman and Nicobar Islands", code: "35" },
  { name: "Andhra Pradesh", code: "37" },
  { name: "Arunachal Pradesh", code: "12" },
  { name: "Assam", code: "18" },
  { name: "Bihar", code: "10" },
  { name: "Chandigarh", code: "04" },
  { name: "Chhattisgarh", code: "22" },
  { name: "Dadra and Nagar Haveli and Daman and Diu", code: "26" },
  { name: "Delhi", code: "07" },
  { name: "Goa", code: "30" },
  { name: "Gujarat", code: "24" },
  { name: "Haryana", code: "06" },
  { name: "Himachal Pradesh", code: "02" },
  { name: "Jammu and Kashmir", code: "01" },
  { name: "Jharkhand", code: "20" },
  { name: "Karnataka", code: "29" },
  { name: "Kerala", code: "32" },
  { name: "Ladakh", code: "38" },
  { name: "Lakshadweep", code: "31" },
  { name: "Madhya Pradesh", code: "23" },
  { name: "Maharashtra", code: "27" },
  { name: "Manipur", code: "14" },
  { name: "Meghalaya", code: "17" },
  { name: "Mizoram", code: "15" },
  { name: "Nagaland", code: "13" },
  { name: "Odisha", code: "21" },
  { name: "Puducherry", code: "34" },
  { name: "Punjab", code: "03" },
  { name: "Rajasthan", code: "08" },
  { name: "Sikkim", code: "11" },
  { name: "Tamil Nadu", code: "33" },
  { name: "Telangana", code: "36" },
  { name: "Tripura", code: "16" },
  { name: "Uttar Pradesh", code: "09" },
  { name: "Uttarakhand", code: "05" },
  { name: "West Bengal", code: "19" },
];

/** Home-market states first in pickers, then the rest alphabetically. */
const FIRST = ["Tamil Nadu", "Puducherry", "Kerala", "Karnataka", "Andhra Pradesh", "Telangana"];
export const STATE_NAMES = [...FIRST, ...INDIAN_STATES.map((s) => s.name).filter((n) => !FIRST.includes(n))];

export const stateCode = (name: string) => INDIAN_STATES.find((s) => s.name.toLowerCase() === name.trim().toLowerCase())?.code ?? "";
export const stateFromCode = (code: string) => INDIAN_STATES.find((s) => s.code === code)?.name ?? "";

// ───────────── cleaners (what fields do as the user types) ─────────────

export const onlyDigits = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);
export const cleanGstin = (v: string) => v.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 15);
/** Strip +91 / leading 0 so "+91 98765 43210" and "098765 43210" become ten digits. */
export function cleanMobile(v: string) {
  let d = v.replace(/\D/g, "");
  if (d.length > 10 && d.startsWith("91")) d = d.slice(2);
  else if (d.length > 10 && d.startsWith("0")) d = d.slice(1);
  return d.slice(0, 10);
}

// ───────────── checkers ─────────────

export function checkName(v: string, what = "name") {
  const s = v.trim();
  if (!s) return `Enter the ${what}`;
  if (s.length < 2) return `The ${what} is too short`;
  if (s.length > 80) return `Keep the ${what} under 80 characters`;
  if (!/^[\p{L}][\p{L}\p{M} .'-]*$/u.test(s)) return `Use letters only in the ${what} (spaces, . ' - allowed)`;
  return "";
}

/** Company / business names also allow digits and & , ( ) / */
export function checkCompanyName(v: string) {
  const s = v.trim();
  if (!s) return "Enter the company name";
  if (s.length < 2) return "The company name is too short";
  if (s.length > 100) return "Keep the company name under 100 characters";
  if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .,'&()/+-]*$/u.test(s)) return "Use letters, numbers and . , ' & ( ) / - only";
  return "";
}

export function checkMobile(v: string) {
  const d = cleanMobile(v);
  if (!d) return "Enter a mobile number";
  if (d.length !== 10) return "Mobile number must be 10 digits";
  if (!/^[6-9]/.test(d)) return "Indian mobile numbers start with 6, 7, 8 or 9";
  return "";
}

/** Business contact: a mobile, or a landline with STD code (10–11 digits, starting 0 allowed). */
export function checkContactNumber(v: string) {
  const raw = v.replace(/[\s()-]/g, "");
  if (!raw) return "Enter a contact number";
  if (!/^\+?\d+$/.test(raw)) return "Use digits only (spaces, - and a leading + are fine)";
  const d = raw.replace(/^\+?91(?=\d{10}$)/, "");
  if (/^[6-9]\d{9}$/.test(d)) return "";
  if (/^0\d{9,10}$/.test(d)) return "";
  return "Enter a 10-digit mobile, or a landline with STD code (e.g. 044 2345 6789)";
}

export function checkPincode(v: string) {
  const s = v.trim();
  if (!s) return "Enter the PIN code";
  if (!/^\d+$/.test(s)) return "PIN code has digits only";
  if (s.length !== 6) return "PIN code must be 6 digits";
  if (s[0] === "0") return "PIN codes don't start with 0";
  return "";
}

export function checkEmail(v: string, required = true) {
  const s = v.trim();
  if (!s) return required ? "Enter an email address" : "";
  if (s.length > 120) return "Email is too long";
  if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(s)) return "Enter a valid email, like name@example.com";
  return "";
}

export function checkWebsite(v: string, required = false) {
  const s = v.trim();
  if (!s) return required ? "Enter the website" : "";
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return "Enter a valid website, like www.sheshines.in";
  }
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(url.hostname)) return "Enter a valid website, like www.sheshines.in";
  return "";
}
/** Stored form: always with https:// */
export const normalizeWebsite = (v: string) => (!v.trim() ? "" : /^https?:\/\//i.test(v.trim()) ? v.trim() : `https://${v.trim()}`);

export function checkText(v: string, what: string, min = 2, max = 120) {
  const s = v.trim();
  if (!s) return `Enter the ${what}`;
  if (s.length < min) return `The ${what} is too short`;
  if (s.length > max) return `Keep the ${what} under ${max} characters`;
  if (/[<>{}]/.test(s)) return `The ${what} can't contain < > { }`;
  return "";
}

export function checkState(v: string) {
  if (!v.trim()) return "Choose the state";
  return stateCode(v) ? "" : "Choose a state from the list";
}

const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
/** GSTIN check digit (the 15th character), per the GSTN algorithm. */
export function gstinCheckDigit(first14: string) {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = GSTIN_CHARS.indexOf(first14[i]) * (i % 2 ? 2 : 1);
    sum += Math.floor(v / 36) + (v % 36);
  }
  return GSTIN_CHARS[(36 - (sum % 36)) % 36];
}

/**
 * Validates format, state code and check digit. When `state` is given,
 * the GSTIN must be registered in that state (its first two digits).
 */
export function checkGstin(v: string, opts: { required?: boolean; state?: string } = {}) {
  const s = cleanGstin(v);
  if (!s) return opts.required ? "Enter the GST number" : "";
  if (s.length !== 15) return `GST number has 15 characters (${s.length} entered)`;
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(s)) return "This doesn't look like a GST number (e.g. 33ABCDE1234F1Z5)";
  if (!stateFromCode(s.slice(0, 2))) return `${s.slice(0, 2)} isn't a valid GST state code`;
  if (gstinCheckDigit(s.slice(0, 14)) !== s[14]) return "GST number has a typo — the last character doesn't match";
  if (opts.state && stateCode(opts.state) && stateCode(opts.state) !== s.slice(0, 2)) {
    return `This GST number is registered in ${stateFromCode(s.slice(0, 2))}, not ${opts.state}`;
  }
  return "";
}

export const formatGstinHint = (v: string) => {
  const s = cleanGstin(v);
  return s.length >= 2 && stateFromCode(s.slice(0, 2)) ? `Registered in ${stateFromCode(s.slice(0, 2))}` : "";
};

/** Field checks for a delivery address form (keys match the Address model). */
export const ADDRESS_CHECKS: Record<string, (v: string) => string> = {
  pincode: checkPincode,
  phone: checkMobile,
  fullName: (v) => checkName(v, "full name"),
  house: (v) => checkText(v, "house / flat number", 1, 80),
  street: (v) => checkText(v, "street", 2, 120),
  area: (v) => checkText(v, "area / locality", 2, 120),
  city: (v) => checkText(v, "city", 2, 60),
  district: (v) => checkText(v, "district", 2, 60),
  state: checkState,
};
