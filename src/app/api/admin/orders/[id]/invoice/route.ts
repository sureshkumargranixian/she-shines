import { handler } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/admin";
import { invoicePdfResponse } from "@/lib/invoice-response";

/** Invoice PDF for staff with order access. ?inline=1 opens it in the browser instead of downloading. */
export const GET = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAdminApi("orders");
  return invoicePdfResponse((await params).id, { inline: new URL(req.url).searchParams.get("inline") === "1" });
});
