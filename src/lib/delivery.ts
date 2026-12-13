import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";

export type PincodeResult = {
  pincode: string;
  serviceable: boolean;
  deliveryDays: number;
  codAvailable: boolean;
  message: string;
  zone?: string;
  city?: string;
  district?: string;
  state?: string;
};

const cityCache = new Map<string, { city?: string; district?: string; state?: string }>();

/** Optional lookup of area/city for a PIN code via India Post's public API. Never blocks checkout. */
export async function lookupPincodePlace(pincode: string) {
  if (cityCache.has(pincode)) return cityCache.get(pincode)!;
  try {
    const res = await fetch(`https://api.postalpincode.in/pincode/${pincode}`, { signal: AbortSignal.timeout(2500) });
    const json = (await res.json()) as { Status: string; PostOffice?: { Name: string; District: string; State: string; Block: string }[] }[];
    const po = json?.[0]?.PostOffice?.[0];
    const place = po ? { city: po.Block && po.Block !== "NA" ? po.Block : po.District, district: po.District, state: po.State } : {};
    cityCache.set(pincode, place);
    return place;
  } catch {
    return {};
  }
}

export async function checkPincode(pincode: string, withPlace = false): Promise<PincodeResult> {
  const settings = await getSettings();
  if (!/^[1-9]\d{5}$/.test(pincode)) {
    return { pincode, serviceable: false, deliveryDays: 0, codAvailable: false, message: "Enter a valid 6-digit PIN code" };
  }
  const zones = await db.deliveryZone.findMany({ where: { active: true } });
  // Longest matching prefix wins (e.g. "600" Chennai beats "6" Tamil Nadu)
  const zone = zones.filter((z) => pincode.startsWith(z.pincodePrefix)).sort((a, b) => b.pincodePrefix.length - a.pincodePrefix.length)[0];
  const place = withPlace ? await lookupPincodePlace(pincode) : {};
  if (!zone) {
    if (settings.shipping.restrictToZones) {
      return { pincode, serviceable: false, deliveryDays: 0, codAvailable: false, message: "Sorry, we don't deliver to this PIN code yet", ...place };
    }
    const days = settings.shipping.defaultDeliveryDays;
    return { pincode, serviceable: true, deliveryDays: days, codAvailable: settings.shipping.codEnabled, message: `Delivery in ${days}–${days + 2} days`, ...place };
  }
  return {
    pincode,
    serviceable: true,
    deliveryDays: zone.deliveryDays,
    codAvailable: zone.codAvailable && settings.shipping.codEnabled,
    zone: zone.name,
    message: zone.deliveryDays <= 2 ? `Delivery in ${zone.deliveryDays} day${zone.deliveryDays === 1 ? "" : "s"}` : `Delivery in ${zone.deliveryDays}–${zone.deliveryDays + 1} days`,
    ...place,
  };
}

export function estimateDate(days: number) {
  const d = new Date(Date.now() + days * 86400000);
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}
