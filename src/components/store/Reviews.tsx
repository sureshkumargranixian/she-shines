"use client";

import { useState } from "react";
import { Loader2, Star } from "lucide-react";
import { api, useStore } from "./StoreProvider";
import { cn } from "@/lib/utils";
import Link from "next/link";

export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex gap-0.5", className)} aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn("size-4", i <= Math.round(value) ? "fill-champagne text-champagne" : "text-line")} />
      ))}
    </span>
  );
}

export function ReviewForm({ productId }: { productId: string }) {
  const { customer } = useStore();
  const [rating, setRating] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!customer)
    return (
      <p className="text-sm text-ink-soft">
        <Link href="/login" className="font-medium text-champagne-deep underline">
          Log in
        </Link>{" "}
        to write a review.
      </p>
    );
  if (msg?.ok) return <p className="rounded-2xl bg-mist p-4 text-sm text-success">{msg.text}</p>;
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        if (!rating) return setMsg({ ok: false, text: "Please choose a star rating" });
        setBusy(true);
        try {
          await api("/api/reviews", { method: "POST", json: { productId, rating, title: fd.get("title"), body: fd.get("body") } });
          setMsg({ ok: true, text: "Thank you! Your review will appear once it has been checked." });
        } catch (err) {
          setMsg({ ok: false, text: (err as Error).message });
        }
        setBusy(false);
      }}
    >
      <div className="flex gap-1" role="radiogroup" aria-label="Your rating">
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" role="radio" aria-checked={rating === i} aria-label={`${i} star${i > 1 ? "s" : ""}`} onClick={() => setRating(i)}>
            <Star className={cn("size-7 transition", i <= rating ? "fill-champagne text-champagne" : "text-line hover:text-champagne")} />
          </button>
        ))}
      </div>
      <input name="title" maxLength={80} placeholder="Headline (optional)" className="input" />
      <textarea name="body" required minLength={10} maxLength={1500} rows={3} placeholder="What did you like or dislike?" className="input" />
      {msg && !msg.ok && <p className="text-sm text-danger">{msg.text}</p>}
      <button className="btn-primary" disabled={busy}>
        {busy && <Loader2 className="size-4 animate-spin" />} Submit review
      </button>
    </form>
  );
}
