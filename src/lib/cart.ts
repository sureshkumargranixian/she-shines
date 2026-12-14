import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { getCustomer } from "@/lib/auth/customer";
import { GUEST_CART_COOKIE, cookieOptions } from "@/lib/auth/jwt";
import { categoryAncestors } from "@/lib/catalog";
import { computeTotals, lineUnitPrice, type PricedLine } from "@/lib/pricing";
import { getSettings } from "@/lib/settings";
import { expireSales } from "@/lib/offers";

const cartInclude = {
  items: {
    orderBy: { createdAt: "asc" as const },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          sku: true,
          price: true,
          mrp: true,
          stock: true,
          status: true,
          categoryId: true,
          codAvailable: true,
          images: { select: { url: true }, orderBy: { sortOrder: "asc" as const }, take: 1 },
          category: { select: { name: true, active: true } },
          variants: { where: { active: true }, select: { id: true } },
        },
      },
      variant: true,
    },
  },
};

/** Finds the current cart (customer or guest). Creates one when `create` is true. */
export async function getCart(create = false) {
  await expireSales(true); // an ended offer must never be charged
  const customer = await getCustomer();
  if (customer) {
    const existing = await db.cart.findUnique({ where: { customerId: customer.id }, include: cartInclude });
    if (existing || !create) return existing;
    return db.cart.create({ data: { customerId: customer.id }, include: cartInclude });
  }
  const store = await cookies();
  const token = store.get(GUEST_CART_COOKIE)?.value;
  if (token) {
    const existing = await db.cart.findUnique({ where: { guestToken: token }, include: cartInclude });
    if (existing) return existing;
  }
  if (!create) return null;
  const guestToken = randomBytes(24).toString("hex");
  store.set(GUEST_CART_COOKIE, guestToken, cookieOptions(60 * 60 * 24 * 60));
  return db.cart.create({ data: { guestToken }, include: cartInclude });
}

export type CartWithItems = NonNullable<Awaited<ReturnType<typeof getCart>>>;

/** Merges a guest cart into the customer's cart after login. */
export async function mergeGuestCart(customerId: string, guestToken: string | undefined) {
  if (!guestToken) return;
  const guest = await db.cart.findUnique({ where: { guestToken }, include: { items: true } });
  if (!guest) return;
  const cart = (await db.cart.findUnique({ where: { customerId } })) || (await db.cart.create({ data: { customerId } }));
  for (const item of guest.items) {
    const existing = await db.cartItem.findFirst({ where: { cartId: cart.id, productId: item.productId, variantId: item.variantId } });
    if (existing) {
      await db.cartItem.update({ where: { id: existing.id }, data: { quantity: Math.min(10, existing.quantity + item.quantity) } });
    } else {
      await db.cartItem.create({ data: { cartId: cart.id, productId: item.productId, variantId: item.variantId, quantity: item.quantity, savedForLater: item.savedForLater } });
    }
  }
  if (guest.couponCode && !cart.couponCode) await db.cart.update({ where: { id: cart.id }, data: { couponCode: guest.couponCode } });
  await db.cart.delete({ where: { id: guest.id } });
}

export type CartLineView = {
  id: string;
  productId: string;
  variantId: string | null;
  name: string;
  slug: string;
  image: string | null;
  variantLabel: string | null;
  price: number;
  mrp: number;
  quantity: number;
  available: number;
  savedForLater: boolean;
  issue: string | null;
  codAvailable: boolean;
};

export function variantLabel(v?: { size: string | null; color: string | null; shade: string | null } | null) {
  if (!v) return null;
  return [v.size && `Size ${v.size}`, v.color, v.shade && `Shade ${v.shade}`].filter(Boolean).join(" · ") || null;
}

/** Builds a validated, server-priced view of the cart. */
export async function buildCartView(cart: CartWithItems | null, opts: { method?: "standard" | "express"; paymentMethod?: "COD" | "ONLINE"; couponOverride?: string | null } = {}) {
  const settings = await getSettings();
  const lines: CartLineView[] = [];
  const priced: PricedLine[] = [];
  for (const item of cart?.items ?? []) {
    const p = item.product;
    const { price, mrp } = lineUnitPrice(p, item.variant);
    const available = item.variant ? item.variant.stock : p.stock;
    let issue: string | null = null;
    if (p.status !== "ACTIVE" || !p.category.active || (item.variant && !item.variant.active)) issue = "No longer available";
    else if (p.variants.length > 0 && !item.variant) issue = "Please choose an option";
    else if (available <= 0) issue = "Out of stock";
    else if (available < item.quantity) issue = `Only ${available} left`;
    lines.push({
      id: item.id,
      productId: p.id,
      variantId: item.variantId,
      name: p.name,
      slug: p.slug,
      image: p.images[0]?.url ?? null,
      variantLabel: variantLabel(item.variant),
      price,
      mrp,
      quantity: item.quantity,
      available,
      savedForLater: item.savedForLater,
      issue,
      codAvailable: p.codAvailable,
    });
    if (!item.savedForLater && !issue) {
      priced.push({ productId: p.id, categoryIds: await categoryAncestors(p.categoryId), price, mrp, quantity: item.quantity });
    }
  }
  const code = opts.couponOverride !== undefined ? opts.couponOverride : cart?.couponCode;
  const coupon = code ? await db.coupon.findUnique({ where: { code: code.toUpperCase() } }) : null;
  const totals = computeTotals({
    lines: priced,
    coupon,
    shipping: settings.shipping,
    method: opts.method,
    paymentMethod: opts.paymentMethod,
  });
  if (code && !coupon) totals.couponError = "This coupon code is not valid";
  return {
    lines,
    active: lines.filter((l) => !l.savedForLater),
    saved: lines.filter((l) => l.savedForLater),
    totals,
    couponInput: code ?? null,
    hasIssues: lines.some((l) => !l.savedForLater && l.issue),
    codAllowed: settings.shipping.codEnabled && settings.payments.cod && lines.filter((l) => !l.savedForLater).every((l) => l.codAvailable) && totals.total <= settings.shipping.codMaxOrder,
    freeShippingThreshold: settings.shipping.freeShippingThreshold,
  };
}

export async function cartCount() {
  const cart = await getCart(false);
  return cart?.items.filter((i) => !i.savedForLater).reduce((s, i) => s + i.quantity, 0) ?? 0;
}
