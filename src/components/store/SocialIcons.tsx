/** Brand-neutral social glyphs (stroke style matching lucide). */
export function SocialIcon({ kind, className }: { kind: "instagram" | "facebook" | "youtube" | "whatsapp"; className?: string }) {
  const common = { className, fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, viewBox: "0 0 24 24", "aria-hidden": true };
  if (kind === "instagram")
    return (
      <svg {...common}>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
      </svg>
    );
  if (kind === "facebook")
    return (
      <svg {...common}>
        <path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V10H6.5v3.5H9V21h3.5v-7.5H15l.5-3.5h-3V7a1 1 0 0 1 1-1H15z" />
      </svg>
    );
  if (kind === "youtube")
    return (
      <svg {...common}>
        <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
        <path d="m10.5 9.5 4 2.5-4 2.5z" fill="currentColor" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M20 11.6A8.3 8.3 0 0 1 7.8 19L3.5 20.5 5 16.3A8.3 8.3 0 1 1 20 11.6z" />
      <path d="M9 8.6c.3 2.6 2.8 5.2 5.6 5.7l1.1-1.2-1.7-.9-.8.6c-1-.4-1.9-1.3-2.3-2.3l.6-.8-.9-1.7z" />
    </svg>
  );
}
