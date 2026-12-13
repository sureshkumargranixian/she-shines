"use client";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Box, Building2, MessageSquare, RotateCcw, ShoppingBag, Star } from "lucide-react";
import { cn, formatDate } from "@/lib/utils";
import { adminApi } from "./client";
import { Empty } from "./ui";

const ICON: Record<string, React.ElementType> = { order: ShoppingBag, stock: Box, enquiry: Building2, review: Star, return: RotateCcw, contact: MessageSquare };
type N = { id: string; type: string; title: string; body: string | null; link: string | null; read: boolean; createdAt: string };

export function NotificationList({ items }: { items: N[] }) {
  const router = useRouter();
  const unread = items.filter((i) => !i.read).length;
  const mark = async (body: object) => {
    await adminApi("/api/admin/notifications", { body }).catch(() => {});
    router.refresh();
  };
  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <p className="text-sm text-ink-soft">{unread} unread</p>
        {unread > 0 && <button className="btn-ghost btn-sm" onClick={() => mark({ all: true })}>Mark all as read</button>}
      </div>
      {items.length ? (
        <ul className="divide-y divide-line">
          {items.map((n) => {
            const Icon = ICON[n.type] || Bell;
            const body = (
              <div className={cn("flex gap-3 px-5 py-3.5 transition-colors hover:bg-mist/50", !n.read && "bg-champagne-light/20")}>
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", n.read ? "bg-mist text-muted" : "bg-ink text-champagne-light")}><Icon className="size-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm", !n.read && "font-medium")}>{n.title}</p>
                  {n.body && <p className="truncate text-sm text-ink-soft">{n.body}</p>}
                  <p className="mt-0.5 text-xs text-muted">{formatDate(n.createdAt, true)}</p>
                </div>
                {!n.read && <span className="mt-2 size-2 shrink-0 rounded-full bg-rose" aria-label="Unread" />}
              </div>
            );
            return (
              <li key={n.id} onClick={() => !n.read && mark({ id: n.id })}>
                {n.link ? <NextLink href={n.link}>{body}</NextLink> : body}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title="You're all caught up" />
      )}
    </div>
  );
}
