// Shared frame and small pieces for the proximity supervisor screens.
import { useEffect } from "react";
import { CircleCheck, X } from "lucide-react";

export function Stat({ label, value, tone }) {
  return (
    <div className="flex items-baseline gap-2 px-5 py-2.5">
      <span className={`text-xl font-bold tabular-nums ${tone === "error" ? "text-[#B91900]" : "text-heading"}`}>{value}</span>
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  );
}

export function StatStrip({ children }) {
  return <div className="inline-flex flex-wrap divide-x divide-border rounded-lg border border-border bg-card">{children}</div>;
}

/** Folder tabs that touch the panel below. Arrow keys move between tabs. */
export function FolderTabs({ tabs, active, onChange, idPrefix }) {
  const onKeyDown = (e) => {
    const i = tabs.findIndex((t) => t.id === active);
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = tabs[(i + step + tabs.length) % tabs.length];
    onChange(next.id);
    document.getElementById(`${idPrefix}-tab-${next.id}`)?.focus();
  };
  return (
    <div role="tablist" onKeyDown={onKeyDown} className="relative z-10 flex items-end [&>*+*]:-ml-px">
      {tabs.map((t) => {
        const on = t.id === active;
        return (
          <button
            key={t.id}
            id={`${idPrefix}-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={on}
            aria-controls={`${idPrefix}-panel`}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(t.id)}
            className={`relative -mb-px flex items-center justify-center gap-2 rounded-t-lg border px-6 text-lg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary ${
              on
                ? "z-10 h-[52px] border-primary border-b-white bg-white font-bold text-primary after:absolute after:-inset-x-px after:bottom-0 after:h-[3px] after:bg-primary"
                : "h-12 border-border bg-[#F7F7F7] font-medium text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/** Green toast at the bottom of the page. Closes itself after 4 seconds. */
export function Toast({ text, onClose }) {
  useEffect(() => {
    if (!text) return;
    const t = setTimeout(onClose, 4000);
    return () => clearTimeout(t);
  }, [text, onClose]);
  return (
    <div role="status" aria-live="polite">
      {text && (
        <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-lg bg-[#00703C] py-3 pl-4 pr-2 text-base font-medium text-white shadow-lg">
          <CircleCheck className="size-5 shrink-0" aria-hidden="true" />
          {text}
          <button type="button" aria-label="Close" onClick={onClose} className="ml-2 grid size-7 place-items-center rounded hover:bg-white/15">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

/** Page frame for the proximity supervisor: the same module-landing frame as the other DIGIT HCM modules. */
export function SupervisorLayout({ children }) {
  return (
    <main className="min-w-0 flex-1 bg-muted/40 px-6 pb-28 pt-4">
      <div className="flex w-full flex-col gap-6">{children}</div>
    </main>
  );
}

/** Page heading: 40px condensed title and one line under it. */
export function PageHead({ title, sub, actions }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="font-condensed text-[40px] font-bold leading-[1.14] text-heading">{title}</h1>
        {sub && <p className="mt-2 text-base leading-[1.37] text-[#505A5F]">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </div>
  );
}
