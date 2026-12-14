import { requireAdminPage } from "@/lib/auth/admin";
import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/components/admin/ui";
import { CompanyForm } from "@/components/admin/CompanyForm";

export const metadata = { title: "Company & Billing" };

export default async function CompanyPage() {
  await requireAdminPage("settings");
  const { company } = await getSettings();
  return (
    <>
      <PageHeader title="Company & Billing" description="Your business details, printed as the seller on every invoice. Your state decides CGST + SGST or IGST." />
      <CompanyForm initial={company} />
    </>
  );
}
