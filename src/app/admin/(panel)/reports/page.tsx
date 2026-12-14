import { withBase } from "@/lib/base-path";
import NextLink from "next/link";
import { Download } from "lucide-react";
import { requireAdminPage } from "@/lib/auth/admin";
import { cartConversion, parseRange, pct, repeatCustomerRate, salesSummary } from "@/lib/admin/analytics";
import { buildReport, REPORT_TYPES, type ReportType, type Unit } from "@/lib/admin/reports";
import { formatINR } from "@/lib/utils";
import { PageHeader, Panel, Table, Empty } from "@/components/admin/ui";
import { RangePicker } from "@/components/admin/RangePicker";
import { ColumnChart } from "@/components/admin/charts";

export const metadata = { title: "Reports" };

export default async function Reports({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdminPage("reports");
  const sp = await searchParams;
  const type = (REPORT_TYPES.some(([k]) => k === sp.type) ? sp.type : "sales") as ReportType;
  const unit = (["day", "week", "month", "year"].includes(sp.unit) ? sp.unit : "day") as Unit;
  const range = parseRange(sp);
  const [summary, repeat, conv, report] = await Promise.all([
    salesSummary(range.from, range.to),
    repeatCustomerRate(range.from, range.to),
    cartConversion(range.from, range.to),
    buildReport(type, range, unit),
  ]);
  const link = (patch: Record<string, string>) => `/admin/reports?${new URLSearchParams({ ...sp, ...patch })}`;
  const exportQs = new URLSearchParams({ ...sp, type, unit });

  return (
    <>
      <PageHeader title="Reports" description="Sales, category and product performance, inventory and more. Download any report for Excel." actions={<RangePicker current={range.key} />} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-6">
        {[
          ["Revenue", formatINR(summary.revenue)],
          ["Orders", String(summary.orders)],
          ["Average order value", formatINR(summary.aov)],
          ["Repeat customer rate", pct(repeat.rate), `${repeat.repeat} of ${repeat.buyers} buyers`],
          ["Cart → order conversion", pct(conv.rate), `${conv.orders} orders from ${conv.carts} carts`],
          ["Cancellation rate", pct(summary.cancellationRate), `${summary.cancelled} of ${summary.allOrders}`],
        ].map(([l, v, n]) => (
          <div key={l} className="rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-soft">
            <p className="text-xs text-ink-soft">{l}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{v}</p>
            {n && <p className="text-xs text-muted">{n}</p>}
          </div>
        ))}
      </div>

      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
        {REPORT_TYPES.map(([k, l]) => <NextLink key={k} href={link({ type: k })} className={type === k ? "chip chip-active" : "chip"}>{l}</NextLink>)}
      </div>

      <Panel
        title={`${REPORT_TYPES.find(([k]) => k === type)![1]} · ${range.label}`}
        bodyClass="p-0"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {type === "sales" && (
              <div className="flex gap-1 rounded-full bg-mist p-1">
                {(["day", "week", "month", "year"] as const).map((u) => (
                  <NextLink key={u} href={link({ unit: u })} className={`rounded-full px-3 py-1 text-xs ${unit === u ? "bg-white font-medium shadow-soft" : "text-ink-soft"}`}>{u === "day" ? "Daily" : u === "week" ? "Weekly" : u === "month" ? "Monthly" : "Yearly"}</NextLink>
                ))}
              </div>
            )}
            <a href={withBase(`/api/admin/reports/export?${exportQs}&format=xlsx`)} className="btn-outline btn-sm"><Download className="size-3.5" /> Excel</a>
            <a href={withBase(`/api/admin/reports/export?${exportQs}&format=csv`)} className="btn-ghost btn-sm">CSV</a>
          </div>
        }
      >
        {type === "sales" && report.rows.length > 0 && (
          <div className="border-b border-line p-5">
            <ColumnChart height={240} title="Revenue by period" data={report.rows.map((r) => ({ key: String(r.period), label: String(r.period), value: Number(r.revenue), detail: `${r.orders} orders` }))} />
          </div>
        )}
        {report.rows.length ? (
          <Table>
            <thead><tr>{report.columns.map((c) => <th key={c.key} className={c.money || c.num ? "text-right" : ""}>{c.label}</th>)}</tr></thead>
            <tbody>
              {report.rows.map((r, i) => (
                <tr key={i}>
                  {report.columns.map((c) => (
                    <td key={c.key} className={c.money || c.num ? "text-right tabular-nums" : ""}>{c.money ? formatINR(Number(r[c.key])) : String(r[c.key] ?? "")}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty title="No data for this period" text="Try a longer date range." />
        )}
      </Panel>
      <p className="mt-4 text-xs text-muted">Revenue counts confirmed, processing, shipped and delivered orders. Conversion uses carts created in the period; for full visit-to-order conversion, connect Google Analytics 4 in Analytics &amp; Tracking.</p>
    </>
  );
}
