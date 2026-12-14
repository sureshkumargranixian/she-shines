"use client";

import { usePathname } from "next/navigation";
import { SocialIcon } from "./SocialIcons";
import { cn } from "@/lib/utils";

/** Pages whose own sticky purchase bar sits where this button would on phones and tablets. */
const STICKY_BAR = /^\/(cart|checkout|p\/)/;

export function WhatsAppButton({ number }: { number: string }) {
  const pathname = usePathname();
  const href = `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent("Hi SHE SHINES! I need help with…")}`;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className={cn(
        "fixed bottom-[76px] right-4 z-40 grid size-12 place-items-center rounded-full bg-[#25d366] text-white shadow-lift transition hover:scale-105 md:bottom-6 md:right-6 md:size-14",
        STICKY_BAR.test(pathname) && "hidden lg:grid",
      )}
    >
      <SocialIcon kind="whatsapp" className="size-6 md:size-7" />
    </a>
  );
}
