import NextLink from "next/link";
import { cn } from "@/lib/utils";

export function PageHeader({ title, description, actions, back }: { title: string; description?: string; actions?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && (
          <NextLink href={back.href} className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
            ‹ {back.label}
          </NextLink>
        )}
        <h1 className="font-display text-[1.9rem] leading-tight">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-ink-soft">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, action, children, className, bodyClass }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string; bodyClass?: string }) {
  return (
    <section className={cn("rounded-[var(--radius-card)] border border-line bg-white shadow-soft", className)}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h2 className="font-medium">{title}</h2>
          {action}
        </div>
      )}
      <div className={cn("p-5", bodyClass)}>{children}</div>
    </section>
  );
}

const TONES: Record<string, string> = {
  green: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-rose-50 text-rose-800 ring-rose-200",
  blue: "bg-sky-50 text-sky-800 ring-sky-200",
  violet: "bg-violet-50 text-violet-800 ring-violet-200",
  gold: "bg-champagne-light/60 text-champagne-deep ring-champagne/40",
  grey: "bg-mist text-ink-soft ring-line",
};

const STATUS_TONE: Record<string, keyof typeof TONES> = {
  PENDING: "amber", CONFIRMED: "blue", PROCESSING: "violet", SHIPPED: "blue", OUT_FOR_DELIVERY: "violet", DELIVERED: "green",
  CANCELLED: "red", RETURNED: "grey", REFUNDED: "grey", PAID: "green", FAILED: "red", COD_PENDING: "amber", AUTHORIZED: "blue",
  PARTIALLY_REFUNDED: "grey", REQUESTED: "amber", APPROVED: "green", REJECTED: "red", PICKED_UP: "blue", NEW: "amber", CONTACTED: "blue",
  QUOTED: "violet", CONVERTED: "green", CLOSED: "grey", ACTIVE: "green", DRAFT: "grey", ARCHIVED: "grey", BLOCKED: "red",
  SUPER_ADMIN: "gold", MANAGER: "violet", EDITOR: "blue", SUPPORT: "grey", PERCENT: "gold", FIXED: "gold", FREE_SHIPPING: "green",
};

export function Badge({ children, tone, status }: { children: React.ReactNode; tone?: keyof typeof TONES; status?: string }) {
  const t = tone || (status ? STATUS_TONE[status] : undefined) || "grey";
  return <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset", TONES[t])}>{children}</span>;
}

export function humanize(v: string) {
  return v.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
}

export function StatusBadge({ status }: { status: string }) {
  return <Badge status={status}>{humanize(status)}</Badge>;
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <span className="gem-ring mb-2 grid size-12 place-items-center rounded-full"><span className="size-10 rounded-full bg-white" /></span>
      <p className="font-medium">{title}</p>
      {text && <p className="max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Table({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-xs [&_th]:font-medium [&_th]:text-muted [&_thead]:bg-mist/70 [&_tbody_tr]:border-t [&_tbody_tr]:border-line [&_tbody_tr:hover]:bg-mist/40">
        {children}
      </table>
    </div>
  );
}

export function Pager({ page, total, pageSize, href }: { page: number; total: number; pageSize: number; href: (p: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm">
      <span className="text-muted">Page {page} of {pages} · {total} total</span>
      <div className="flex gap-2">
        {page > 1 && <NextLink className="btn-outline btn-sm" href={href(page - 1)}>Previous</NextLink>}
        {page < pages && <NextLink className="btn-outline btn-sm" href={href(page + 1)}>Next</NextLink>}
      </div>
    </div>
  );
}
