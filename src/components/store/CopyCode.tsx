"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        await navigator.clipboard?.writeText(code).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
      className="mt-4 flex w-full items-center justify-between rounded-full border border-dashed border-champagne-deep/50 bg-white px-4 py-2.5 font-medium tracking-[0.14em] text-ink transition hover:bg-champagne-light/40"
      aria-label={`Copy code ${code}`}
    >
      {code}
      <span className="flex items-center gap-1 text-xs font-normal tracking-normal text-champagne-deep">
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy"}
      </span>
    </button>
  );
}
