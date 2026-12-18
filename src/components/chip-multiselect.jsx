import { useEffect, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { Checkbox } from "@/components/flow-controls";

/**
 * Multi-select in the DIGIT MultiSelectDropdown style: type in the field to search, tick options in the list,
 * and the picks show as chips under the field (the first 2, then "+N more"), with Clear All.
 */
export function ChipMultiSelect({ id, label, placeholder, options, selected, onChange, chips = 2 }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [showAll, setShowAll] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  useEffect(() => {
    if (!open) setQ("");
  }, [open]);

  const shown = options.filter((o) => o.value.toLowerCase().includes(q.trim().toLowerCase()));
  const order = (list) => options.map((o) => o.value).filter((v) => list.includes(v));
  const toggle = (v) => onChange(order(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]));
  const allOn = shown.length > 0 && shown.every((o) => selected.includes(o.value));
  const someOn = shown.some((o) => selected.includes(o.value));
  const setShown = (on) => onChange(order(on ? [...new Set([...selected, ...shown.map((o) => o.value)])] : selected.filter((v) => !shown.some((o) => o.value === v))));
  const visibleChips = showAll ? selected : selected.slice(0, chips);
  const extra = selected.length - visibleChips.length;

  return (
    <div ref={ref} className="relative min-w-0 flex-1">
      <div className={`flex items-center rounded-[2px] border bg-white focus-within:outline focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-[#B91900] ${open ? "border-[#C84C0E]" : "border-[#505A5F]"}`}>
        <input
          id={id}
          type="text"
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={`${id}-list`}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={selected.length ? `${selected.length} selected` : placeholder}
          className={`h-10 min-w-0 flex-1 focus-no-outline bg-transparent px-3 text-sm outline-none ${selected.length ? "placeholder:text-[#363636]" : "placeholder:text-[#505A5F]"}`}
        />
        <button type="button" tabIndex={-1} aria-hidden onClick={() => setOpen((o) => !o)} className="flex h-10 w-9 items-center justify-center text-[#363636]">
          <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>

      {open && (
        <div id={`${id}-list`} role="listbox" aria-multiselectable="true" aria-label={label} className="absolute z-40 mt-1 max-h-72 w-full min-w-[240px] overflow-auto rounded-[2px] border border-[#D6D5D4] bg-white shadow-lg">
          {shown.length === 0 ? (
            <p className="px-3 py-3 text-sm text-[#505A5F]">No results for “{q}”</p>
          ) : (
            <>
              {shown.length > 1 && (
                <button type="button" role="option" aria-selected={allOn} onClick={() => setShown(!allOn)} className="flex w-full items-center gap-3 border-b border-[#D6D5D4] px-3 py-2.5 text-left hover:bg-[#FBEEE8]">
                  <Checkbox checked={allOn} indeterminate={!allOn && someOn} size="size-4.5" />
                  <span className="text-sm font-semibold text-[#363636]">{q ? `Select All ${shown.length} Results` : "Select All"}</span>
                </button>
              )}
              {shown.map((o) => {
                const on = selected.includes(o.value);
                return (
                  <button key={o.value} type="button" role="option" aria-selected={on} onClick={() => toggle(o.value)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-[#FBEEE8]">
                    <Checkbox checked={on} size="size-4.5" />
                    <span className="text-sm text-[#363636]">{o.value}</span>
                    {o.meta && <span className="ml-auto shrink-0 text-xs text-[#505A5F]">{o.meta}</span>}
                  </button>
                );
              })}
            </>
          )}
        </div>
      )}

      {selected.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-2" role="region" aria-label={`Selected ${label}`}>
          {visibleChips.map((v) => (
            <span key={v} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#D6D5D4] bg-[#EFF8FF] pl-3 pr-1.5 text-sm text-[#363636]">
              <span className="max-w-[140px] truncate">{v}</span>
              <button type="button" aria-label={`Remove ${v}`} onClick={() => toggle(v)} className="flex size-5 items-center justify-center rounded-full text-[#363636] hover:bg-[#D6D5D4]">
                <X className="size-3.5" />
              </button>
            </span>
          ))}
          {extra > 0 && (
            <button type="button" onClick={() => setShowAll(true)} className="text-sm font-semibold text-[#C84C0E] hover:underline">
              +{extra} more
            </button>
          )}
          {showAll && selected.length > chips && (
            <button type="button" onClick={() => setShowAll(false)} className="text-sm font-semibold text-[#C84C0E] hover:underline">
              Show less
            </button>
          )}
          <button type="button" onClick={() => onChange([])} className="h-8 rounded-[4px] border border-[#C84C0E] px-2 text-sm text-[#C84C0E]">
            Clear All
          </button>
        </div>
      )}
    </div>
  );
}
