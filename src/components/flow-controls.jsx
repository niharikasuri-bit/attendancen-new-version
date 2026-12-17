import { Check } from "lucide-react";

export const backButtonClass =
  "flex items-center gap-1.5 rounded-md border border-primary px-5 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-primary/5";

export const primaryButtonClass =
  "rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50";

export function Checkbox({ checked, indeterminate = false, size = "size-4", inverse = false }) {
  // DS checkbox: white box, #505A5F border when off; #C84C0E border + tick (or inner square) when on.
  const on = checked || indeterminate;
  return (
    <span
      className={`flex ${size} shrink-0 items-center justify-center rounded-[2px] border-2 ${
        inverse ? "border-white bg-transparent text-white" : on ? "border-[#C84C0E] bg-white text-[#C84C0E]" : "border-[#505A5F] bg-white"
      }`}
    >
      {checked ? <Check className="size-[80%]" strokeWidth={2.5} /> : indeterminate && <span className={`size-1/2 ${inverse ? "bg-white" : "bg-[#C84C0E]"}`} />}
    </span>
  );
}

export function RadioDot({ selected, className = "" }) {
  return (
    <span
      className={`box-border flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 ${
        selected ? "border-primary" : "border-muted-foreground/40"
      } ${className}`}
    >
      {selected && <span className="block size-2 shrink-0 rounded-full bg-primary" />}
    </span>
  );
}

/** Selectable card with a radio dot, title and description. */
export function RadioCard({ label, text, selected, onSelect, dotClassName, idleBg = "bg-info-bg", align = "start" }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full ${align === "center" ? "items-center" : "items-start"} gap-3 rounded-lg border p-4 text-left transition-colors ${
        selected ? "border-primary bg-selected-bg" : `border-border ${idleBg} hover:border-muted-foreground/30`
      }`}
    >
      <RadioDot selected={selected} className={dotClassName} />
      <span className="min-w-0">
        <span className="block text-sm font-bold text-heading">{label}</span>
        <span className="mt-1 block text-xs text-muted-foreground">{text}</span>
      </span>
    </button>
  );
}
