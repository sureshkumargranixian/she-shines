import Link from "next/link";
import { cn } from "@/lib/utils";

/** Text wordmark: Bodoni capitals with a four-point "shine" between the words. */
export function Logo({ className, light = false, size = "md" }: { className?: string; light?: boolean; size?: "sm" | "md" | "lg" }) {
  const text = size === "lg" ? "text-[30px] sm:text-[36px]" : size === "sm" ? "text-[17px]" : "text-[19px] sm:text-[23px]";
  return (
    <Link href="/" aria-label="SHE SHINES home" className={cn("group inline-flex items-center select-none", className)}>
      <span className={cn("font-display font-medium leading-none tracking-[0.2em] whitespace-nowrap", text, light ? "text-white" : "text-ink")}>
        SHE
        <svg viewBox="0 0 24 24" aria-hidden className="mx-[0.28em] inline-block h-[0.62em] w-[0.62em] -translate-y-[0.06em] text-champagne transition-transform duration-500 group-hover:rotate-45">
          <path d="M12 0c1.1 7.2 3.9 9.9 12 12-8.1 1.1-10.9 3.9-12 12-1.1-8.1-3.9-10.9-12-12 8.1-2.1 10.9-4.8 12-12z" fill="currentColor" />
        </svg>
        SHINES
      </span>
    </Link>
  );
}
