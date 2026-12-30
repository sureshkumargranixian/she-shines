import { Fragment } from "react";
import { cn } from "@/lib/utils";

/**
 * Splits text into words that rise in one after another.
 * mode "load" plays once when shown (hero); "scroll" plays as it enters the screen (section titles).
 * Screen readers get the plain text once.
 */
export function Kinetic({ text, mode = "load", delayMs = 0, className }: { text: string; mode?: "load" | "scroll"; delayMs?: number; className?: string }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <span className={cn("kinetic", mode === "scroll" && "reveal-kinetic", className)} style={{ ["--d" as string]: `${delayMs}ms` }}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((w, i) => (
          <Fragment key={i}>
            <span className="kw">
              <span style={{ ["--i" as string]: i }}>{w}</span>
            </span>
            {i < words.length - 1 ? " " : null}
          </Fragment>
        ))}
      </span>
    </span>
  );
}
