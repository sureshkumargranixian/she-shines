import { notFound } from "next/navigation";
import { getResource } from "@/lib/admin/resources";
import { requireAdminPage } from "@/lib/auth/admin";
import { PageHeader } from "@/components/admin/ui";
import { ResourceManager } from "@/components/admin/ResourceManager";

export async function generateMetadata({ params }: { params: Promise<{ resource: string }> }) {
  return { title: getResource((await params).resource)?.label || "Admin" };
}

export default async function ResourcePage({ params }: { params: Promise<{ resource: string }> }) {
  const res = getResource((await params).resource);
  if (!res) notFound();
  await requireAdminPage(res.permission);
  return (
    <>
      <PageHeader title={res.label} description={res.description} />
      <ResourceManager resourceKey={res.key} />
    </>
  );
}
