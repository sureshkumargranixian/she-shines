"use client";
import { Printer } from "lucide-react";
export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="btn-outline btn-sm">
      <Printer className="size-4" /> Print
    </button>
  );
}
