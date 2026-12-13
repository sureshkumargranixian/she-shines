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
