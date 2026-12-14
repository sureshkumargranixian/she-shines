/**
 * Removes demo orders, demo reviews and demo customers created by the seed,
 * keeping all catalogue and content (which you can edit in the admin).
 * Run before launch:  npm run db:clear-demo
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  const orders = await db.order.deleteMany({ where: { isDemo: true } });
  // Start real invoice numbering at 1 — but only if no real invoice has been issued yet.
  const realInvoices = await db.order.count({ where: { invoiceNumber: { not: null } } });
  if (!realInvoices) await db.invoiceCounter.deleteMany();
  const reviews = await db.review.deleteMany({ where: { isDemo: true } });
  // The seed records which customers/enquiries are demo; real customers are never touched.
  const marker = await db.setting.findUnique({ where: { key: "demo" } });
  const demo = (marker?.value || {}) as { customerIds?: string[]; enquiryIds?: string[] };
  const customers = await db.customer.deleteMany({ where: { id: { in: demo.customerIds || [] }, orders: { none: {} } } });
  const enquiries = await db.bulkEnquiry.deleteMany({ where: { id: { in: demo.enquiryIds || [] } } });
  await db.setting.deleteMany({ where: { key: "demo" } });
  // Recompute ratings and sold counts from what is left
  const products = await db.product.findMany({ select: { id: true } });
  for (const p of products) {
    const agg = await db.review.aggregate({ where: { productId: p.id, status: "APPROVED" }, _avg: { rating: true }, _count: true });
    const sold = await db.orderItem.aggregate({ where: { productId: p.id, order: { status: { notIn: ["CANCELLED", "PENDING"] } } }, _sum: { quantity: true } });
    await db.product.update({ where: { id: p.id }, data: { ratingAvg: Math.round((agg._avg.rating || 0) * 10) / 10, ratingCount: agg._count, soldCount: sold._sum.quantity || 0, viewCount: 0 } });
  }
  await db.notification.deleteMany({});
  console.log(`Removed ${orders.count} demo orders, ${reviews.count} demo reviews, ${customers.count} demo customers, ${enquiries.count} demo enquiries.${realInvoices ? "" : " Invoice numbering restarts at 1."}`);
}

main().finally(() => db.$disconnect());
