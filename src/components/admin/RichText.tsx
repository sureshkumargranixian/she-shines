"use client";
import { useEffect, useRef, useState } from "react";
import { Bold, Code, Heading2, Heading3, Italic, Link as LinkIcon, List, ListOrdered, Pilcrow, Quote, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Lightweight rich-text editor for non-technical editors. Output HTML is
 * sanitised on the server with an allow-list before it is stored or shown.
 */
export function RichText({ value, onChange, minHeight = 220, label }: { value: string; onChange: (html: string) => void; minHeight?: number; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [html, setHtml] = useState(false);
  const last = useRef(value);

  useEffect(() => {
    if (ref.current && value !== last.current) {
      ref.current.innerHTML = value || "";
      last.current = value;
    }
  }, [value]);
  useEffect(() => {
    if (ref.current && !html) ref.current.innerHTML = value || "";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [html]);

  const emit = () => {
    const v = ref.current?.innerHTML || "";
    last.current = v;
    onChange(v);
  };
  const cmd = (c: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand(c, false, arg);
    emit();
  };
  const tools: [React.ElementType, string, () => void][] = [
    [Pilcrow, "Paragraph", () => cmd("formatBlock", "p")],
    [Heading2, "Heading", () => cmd("formatBlock", "h2")],
    [Heading3, "Subheading", () => cmd("formatBlock", "h3")],
    [Bold, "Bold", () => cmd("bold")],
    [Italic, "Italic", () => cmd("italic")],
    [List, "Bulleted list", () => cmd("insertUnorderedList")],
    [ListOrdered, "Numbered list", () => cmd("insertOrderedList")],
    [Quote, "Quote", () => cmd("formatBlock", "blockquote")],
    [
      LinkIcon,
      "Link",
      () => {
        const url = prompt("Link address (https://… or /page)");
        if (url && (url.startsWith("/") || /^https?:\/\/|^mailto:|^tel:/.test(url))) cmd("createLink", url);
      },
    ],
    [Undo2, "Undo", () => cmd("undo")],
  ];

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white focus-within:border-champagne">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-line bg-mist/60 px-1.5 py-1" role="toolbar" aria-label="Formatting">
        {!html &&
          tools.map(([Icon, title, fn]) => (
            <button key={title} type="button" title={title} aria-label={title} onMouseDown={(e) => e.preventDefault()} onClick={fn} className="grid size-8 place-items-center rounded-lg text-ink-soft hover:bg-white hover:text-ink">
              <Icon className="size-4" />
            </button>
          ))}
        <button type="button" onClick={() => setHtml((h) => !h)} className={cn("ml-auto flex items-center gap-1 rounded-lg px-2 py-1 text-xs", html ? "bg-ink text-white" : "text-muted hover:bg-white")} aria-pressed={html}>
          <Code className="size-3.5" /> HTML
        </button>
      </div>
      {html ? (
        <textarea aria-label={label ? `${label} (HTML)` : "HTML"} className="block w-full resize-y p-4 font-mono text-xs outline-none" style={{ minHeight }} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <div
          ref={ref}
          role="textbox"
          aria-multiline="true"
          aria-label={label || "Content"}
          contentEditable
          suppressContentEditableWarning
          onInput={emit}
          onBlur={emit}
          className="prose-shine max-w-none overflow-y-auto p-4 text-sm outline-none [&_blockquote]:border-l-2 [&_blockquote]:border-champagne [&_blockquote]:pl-3"
          style={{ minHeight, maxHeight: 560 }}
        />
      )}
    </div>
  );
}
