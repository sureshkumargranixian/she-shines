import { requireAdminPage } from "@/lib/auth/admin";
import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/components/admin/ui";
import { CompanyForm } from "@/components/admin/CompanyForm";
import { InvoiceSeriesForm } from "@/components/admin/InvoiceSeriesForm";
import { seriesStatus } from "@/lib/invoices";

export const metadata = { title: "Company & Billing" };

export default async function CompanyPage() {
  await requireAdminPage("settings");
  const [{ company, invoice }, status] = await Promise.all([getSettings(), seriesStatus()]);
  return (
    <>
      <PageHeader title="Company & Billing" description="Your business details, printed as the seller on every invoice. Your state decides CGST + SGST or IGST." />
      <CompanyForm initial={company} />
      <div className="mt-6 xl:max-w-[calc(100%-23.5rem)]">
        <InvoiceSeriesForm initial={invoice} status={status} />
      </div>
    </>
  );
}
