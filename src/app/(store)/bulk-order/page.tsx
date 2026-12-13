import type { Metadata } from "next";
import { db } from "@/lib/db";
import { PageIntro } from "@/components/store/Listing";
import { BulkEnquiryForm } from "@/components/store/BulkEnquiry";

export const metadata: Metadata = { title: "Bulk & corporate orders", alternates: { canonical: "/bulk-order" } };

export default async function BulkOrder() {
  const cats = await db.category.findMany({ where: { active: true, parentId: null }, orderBy: { sortOrder: "asc" } });
  return (
    <>
      <PageIntro title="Shopping for a group or business?" description="Return gifts, bridal parties, corporate gifting and resale — tell us what you need and we'll send a quote within one working day." crumbs={[{ label: "Bulk orders" }]} />
      <div className="container-x mt-6 max-w-3xl">
        <div className="rounded-[28px] border border-line p-6 sm:p-8">
          <BulkEnquiryForm categories={cats.map((c) => c.name)} />
        </div>
      </div>
    </>
  );
}
