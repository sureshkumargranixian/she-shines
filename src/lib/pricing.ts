/** Pure pricing logic — shared by cart, checkout and tests. All amounts in whole rupees. */

export type PricedLine = {
  productId: string;
  categoryIds: string[]; // the product's category and its ancestors
  price: number;
  mrp: number;
  quantity: number;
};

export type CouponLike = {
  code: string;
  type: "PERCENT" | "FIXED" | "FREE_SHIPPING";
  value: number;
  minOrder: number;
  maxDiscount: number | null;
  scope: string;
  categoryIds: string[];
  productIds: string[];
  startsAt: Date | null;
  endsAt: Date | null;
  active: boolean;
};

export type ShippingConfig = {
  flatFee: number;
  freeShippingThreshold: number;
  codFee: number;
  expressFee: number;
};

export type TotalsInput = {
  lines: PricedLine[];
  coupon?: CouponLike | null;
  shipping: ShippingConfig;
  method?: "standard" | "express";
  paymentMethod?: "COD" | "ONLINE";
  zoneShippingFee?: number | null;
  now?: Date;
};

export type Totals = {
  itemCount: number;
  mrpTotal: number;
  subtotal: number;
  productSavings: number;
  couponDiscount: number;
  couponCode: string | null;
  couponError: string | null;
  shippingFee: number;
  codFee: number;
  total: number;
  freeShippingRemaining: number;
};

export function couponEligibleAmount(lines: PricedLine[], coupon: CouponLike) {
  return lines
    .filter((l) => {
      if (coupon.scope === "product") return coupon.productIds.includes(l.productId);
      if (coupon.scope === "category") return l.categoryIds.some((c) => coupon.categoryIds.includes(c));
      return true;
    })
    .reduce((s, l) => s + l.price * l.quantity, 0);
}

export function evaluateCoupon(lines: PricedLine[], coupon: CouponLike, now = new Date()): { discount: number; freeShipping: boolean; error: string | null } {
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  if (!coupon.active) return { discount: 0, freeShipping: false, error: "This coupon is no longer active" };
  if (coupon.startsAt && coupon.startsAt > now) return { discount: 0, freeShipping: false, error: "This coupon is not active yet" };
  if (coupon.endsAt && coupon.endsAt < now) return { discount: 0, freeShipping: false, error: "This coupon has expired" };
  if (subtotal < coupon.minOrder) return { discount: 0, freeShipping: false, error: `Add items worth ₹${coupon.minOrder - subtotal} more to use ${coupon.code}` };
  const eligible = couponEligibleAmount(lines, coupon);
  if (eligible <= 0) return { discount: 0, freeShipping: false, error: "No items in your cart are eligible for this coupon" };
  if (coupon.type === "FREE_SHIPPING") return { discount: 0, freeShipping: true, error: null };
  let discount = coupon.type === "PERCENT" ? Math.floor((eligible * coupon.value) / 100) : coupon.value;
  if (coupon.maxDiscount != null && coupon.maxDiscount > 0) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.max(0, Math.min(discount, eligible));
  return { discount, freeShipping: false, error: null };
}

export function computeTotals(input: TotalsInput): Totals {
  const { lines, shipping } = input;
  const itemCount = lines.reduce((s, l) => s + l.quantity, 0);
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const mrpTotal = lines.reduce((s, l) => s + Math.max(l.mrp, l.price) * l.quantity, 0);

  let couponDiscount = 0;
  let couponError: string | null = null;
  let freeShipCoupon = false;
  if (input.coupon) {
    const r = evaluateCoupon(lines, input.coupon, input.now);
    couponDiscount = r.discount;
    couponError = r.error;
    freeShipCoupon = r.freeShipping;
  }

  const afterDiscount = subtotal - couponDiscount;
  const baseFee = input.zoneShippingFee ?? shipping.flatFee;
  const qualifiesFree = shipping.freeShippingThreshold > 0 && subtotal >= shipping.freeShippingThreshold;
  let shippingFee = itemCount === 0 || qualifiesFree || freeShipCoupon ? 0 : baseFee;
  if (input.method === "express" && itemCount > 0) shippingFee += shipping.expressFee;
  const codFee = input.paymentMethod === "COD" && itemCount > 0 ? shipping.codFee : 0;

  return {
    itemCount,
    mrpTotal,
    subtotal,
    productSavings: mrpTotal - subtotal,
    couponDiscount,
    couponCode: input.coupon && !couponError ? input.coupon.code : null,
    couponError,
    shippingFee,
    codFee,
    total: Math.max(0, afterDiscount + shippingFee + codFee),
    freeShippingRemaining: qualifiesFree || shipping.freeShippingThreshold <= 0 ? 0 : shipping.freeShippingThreshold - subtotal,
  };
}

export function lineUnitPrice(product: { price: number; mrp: number }, variant?: { price: number | null; mrp: number | null } | null) {
  return { price: variant?.price ?? product.price, mrp: variant?.mrp ?? product.mrp };
}

// ───────────────────────────── GST ─────────────────────────────
// Indian retail prices (and MRP) are GST-inclusive. These helpers split an inclusive
// amount into its taxable value and GST. Paise are used to avoid rounding drift.

export const GST_RATES = [0, 0.25, 3, 5, 12, 18, 28, 40] as const;

/** Splits a GST-inclusive rupee amount: { taxable, gst } in rupees with 2 decimals. */
export function splitInclusive(amountInclusive: number, rate: number) {
  const paise = Math.round(amountInclusive * 100);
  const taxablePaise = Math.round(paise / (1 + rate / 100));
  return { taxable: taxablePaise / 100, gst: (paise - taxablePaise) / 100, taxablePaise, gstPaise: paise - taxablePaise };
}

/** Customer price (whole rupees, GST included) for a price typed before GST. */
export function inclusiveFromBase(base: number, rate: number) {
  return Math.round(base * (1 + rate / 100));
}

/** Price before GST for display in admin, 2 decimals. */
export function baseFromInclusive(inclusive: number, rate: number) {
  return Math.round((inclusive / (1 + rate / 100)) * 100) / 100;
}

export type GstLine = { total: number; rate: number }; // total = inclusive line amount in rupees

/**
 * GST contained in an order. The order discount is shared across lines in proportion
 * to their value (it lowers each line's taxable value); shipping and COD charges are
 * taxed at `chargesRate`. Returns paise.
 */
export function orderGst(lines: GstLine[], discount: number, charges: number, chargesRate: number) {
  const grossP = lines.map((l) => Math.round(l.total * 100));
  const grossSum = grossP.reduce((a, b) => a + b, 0);
  const discP = Math.min(Math.round(discount * 100), grossSum);
  let left = discP;
  const out = lines.map((l, i) => {
    const share = i === lines.length - 1 ? left : grossSum > 0 ? Math.floor((discP * grossP[i]) / grossSum) : 0;
    left -= share;
    const netP = grossP[i] - share;
    const taxablePaise = Math.round(netP / (1 + l.rate / 100));
    return { taxablePaise, gstPaise: netP - taxablePaise };
  });
  const ch = splitInclusive(charges, chargesRate);
  const itemsTaxable = out.reduce((s, l) => s + l.taxablePaise, 0);
  const itemsGst = out.reduce((s, l) => s + l.gstPaise, 0);
  return {
    lines: out,
    chargesTaxablePaise: ch.taxablePaise,
    chargesGstPaise: ch.gstPaise,
    taxablePaise: itemsTaxable + ch.taxablePaise,
    gstPaise: itemsGst + ch.gstPaise,
  };
}
