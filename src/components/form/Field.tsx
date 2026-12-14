"use client";
import { useId, useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Common = {
  id?: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  /** Returns an error message, or "" when the value is fine. */
  check?: (v: string) => string;
  /** Applied while typing, e.g. digits only or upper-case. */
  clean?: (v: string) => string;
  required?: boolean;
  optional?: boolean;
  hint?: React.ReactNode;
  /** Show errors without waiting for the field to be left (after a failed submit). */
  showErrors?: boolean;
  /** Error from the server for this field. */
  serverError?: string;
  className?: string;
  disabled?: boolean;
};

type InputProps = Common & {
  as?: "input";
  type?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
  placeholder?: string;
  maxLength?: number;
  prefix?: string;
};
type SelectProps = Common & { as: "select"; options: string[]; placeholder?: string };
type AreaProps = Common & { as: "textarea"; placeholder?: string; maxLength?: number; rows?: number; autoComplete?: string };

/**
 * Labelled input with live validation: the error shows once the field is left
 * (or after a submit), clears as soon as the value is fixed, and a quiet tick
 * confirms a valid entry. Wired for screen readers with aria-invalid/describedby.
 */
export function Field(props: InputProps | SelectProps | AreaProps) {
  const auto = useId();
  const id = props.id || auto;
  const [touched, setTouched] = useState(false);
  const msg = props.serverError || (props.check ? props.check(props.value) : "");
  const show = (touched || props.showErrors) && !!msg;
  const valid = touched && !msg && props.value.trim() !== "" && !!props.check;
  const describedBy = show ? `${id}-err` : props.hint ? `${id}-hint` : undefined;
  const set = (v: string) => props.onChange(props.clean ? props.clean(v) : v);

  const cls = cn(
    "input pr-10",
    show && "!border-danger/70 bg-danger/[0.03] focus:!ring-danger/20",
  );
  const a11y = { id, "aria-invalid": show || undefined, "aria-describedby": describedBy, required: props.required, disabled: props.disabled };

  let control: React.ReactNode;
  if (props.as === "select") {
    control = (
      <select {...a11y} className={cn(cls, "pr-8")} value={props.value} onChange={(e) => { set(e.target.value); setTouched(true); }} onBlur={() => setTouched(true)}>
        <option value="">{props.placeholder || "Choose…"}</option>
        {props.options.map((o) => <option key={o}>{o}</option>)}
      </select>
    );
  } else if (props.as === "textarea") {
    control = (
      <textarea {...a11y} className={cn(cls, "min-h-20 py-3")} rows={props.rows || 2} maxLength={props.maxLength} placeholder={props.placeholder} autoComplete={props.autoComplete} value={props.value} onChange={(e) => set(e.target.value)} onBlur={() => setTouched(true)} />
    );
  } else {
    const p = props as InputProps;
    control = (
      <div className="relative">
        {p.prefix && <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-sm text-muted">{p.prefix}</span>}
        <input
          {...a11y}
          type={p.type || "text"}
          inputMode={p.inputMode}
          autoComplete={p.autoComplete}
          placeholder={p.placeholder}
          maxLength={p.maxLength}
          className={cn(cls, p.prefix && "pl-12")}
          value={p.value}
          onChange={(e) => set(e.target.value)}
          onBlur={() => setTouched(true)}
        />
      </div>
    );
  }

  return (
    <div className={props.className}>
      <label className="label" htmlFor={id}>
        {props.label}
        {props.required && <span className="text-rose"> *</span>}
        {props.optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      <div className="relative">
        {control}
        {props.as !== "select" && (show || valid) && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" aria-hidden>
            {show ? <AlertCircle className="size-4 text-danger" /> : <CheckCircle2 className="size-4 text-success" />}
          </span>
        )}
      </div>
      {show ? (
        <p id={`${id}-err`} className="mt-1.5 text-xs font-medium text-danger" role="alert">{msg}</p>
      ) : props.hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">{props.hint}</p>
      ) : null}
    </div>
  );
}

/** Runs every check; returns the id of the first failing field (to focus it), or "". */
export function firstInvalid(checks: [id: string, error: string][]) {
  return checks.find(([, e]) => !!e)?.[0] ?? "";
}
export function focusField(id: string) {
  const el = document.getElementById(id);
  el?.scrollIntoView({ behavior: "smooth", block: "center" });
  (el as HTMLInputElement | null)?.focus({ preventScroll: true });
}
