// Shared pieces for the role screens: the metric strip (as on Manage Attendance Register),
// folder tabs and the grey "about" box (as on the Bill page), and the persona card.
import { useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { CalendarCheck, CircleAlert, CircleCheck, ClipboardList, Info, TriangleAlert, UserRound, X } from "lucide-react";
import { SUPERVISOR, PERIOD, PERIODS, SUP_REGISTERS, TODAY, issuesOf, ownDays, statusOf, useSupervisorStore } from "@/lib/supervisor-data";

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

/** Folder tabs that touch the panel below, as on the Bill Inbox. Arrow keys move between tabs. */
export function FolderTabs({ tabs, active, onChange, idPrefix }) {
  const refs = useRef({});
  const onKeyDown = (e) => {
    const i = tabs.findIndex((t) => t.id === active);
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = tabs[(i + step + tabs.length) % tabs.length];
    onChange(next.id);
    refs.current[next.id]?.focus();
  };
  return (
    <div role="tablist" onKeyDown={onKeyDown} className="relative z-10 flex items-end [&>*+*]:-ml-px">
      {tabs.map((t) => {
        const on = t.id === active;
        return (
          <button
            key={t.id}
            ref={(el) => (refs.current[t.id] = el)}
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

/** Grey box with an uppercase title and plain lines, as "About bill generation" on the Bill Inbox. */
export function AboutBox({ title, children }) {
  return (
    <div className="rounded-md border border-border bg-[#FAFAFA]">
      <p className="border-b border-border px-3 py-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{title}</p>
      <div className="px-3 py-2 text-sm text-[#363636]">{children}</div>
    </div>
  );
}

/** Left-hand card: who is signed in, where they work and the billing period. */
export function PersonaCard() {
  return (
    <section aria-label="Signed in as" className="rounded-lg border border-border bg-card p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-[#FBEEE8] text-primary" aria-hidden="true">
          <UserRound className="size-5" />
        </span>
        <div>
          <p className="font-condensed text-lg font-bold leading-tight text-heading">{SUPERVISOR.name}</p>
          <p className="text-sm text-muted-foreground">{SUPERVISOR.role}</p>
        </div>
      </div>
      <dl className="mt-4 grid gap-3 text-sm">
        <div>
          <dt className="text-xs font-medium text-muted-foreground">Works in</dt>
          <dd className="text-foreground">{SUPERVISOR.area}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted-foreground">Billing period</dt>
          <dd className="text-foreground">
            {PERIOD.label} ({PERIOD.from} - {PERIOD.to})
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted-foreground">Own attendance approved by</dt>
          <dd className="text-foreground">{SUPERVISOR.reportsTo}</dd>
        </div>
      </dl>
    </section>
  );
}

export const MarkChip = ({ value }) =>
  value === "P" ? (
    <span className="rounded-xs bg-[#F1FFF8] px-2 py-0.5 text-xs font-semibold text-[#00703C]">Present</span>
  ) : value === "A" ? (
    <span className="rounded-xs bg-[#FFF4F4] px-2 py-0.5 text-xs font-semibold text-[#B91900]">Absent</span>
  ) : value === "O" ? (
    <span className="rounded-xs bg-[#FFF9F0] px-2 py-0.5 text-xs font-semibold text-[#7A4D00]">Outside the rule</span>
  ) : (
    <span className="text-xs text-muted-foreground">Not marked</span>
  );

const TONES = {
  info: { bar: "border-[#0057BD]", bg: "bg-[#DEEFFF]", text: "text-[#0057BD]", Icon: Info },
  success: { bar: "border-[#00703C]", bg: "bg-[#F1FFF8]", text: "text-[#00703C]", Icon: CircleCheck },
  warning: { bar: "border-[#9E5F00]", bg: "bg-[#FFF9F0]", text: "text-[#7A4D00]", Icon: TriangleAlert },
  error: { bar: "border-[#B91900]", bg: "bg-[#FFF4F4]", text: "text-[#B91900]", Icon: CircleAlert },
};

/** Banner in the style of View Register's info box: thick left bar, bold title, one line of body text. */
export function Alert({ tone = "info", title, children, action }) {
  const t = TONES[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex flex-col items-start gap-2 border border-l-[6px] ${t.bar} ${t.bg} py-4 pl-6 pr-6`}>
      <p className={`flex items-center gap-2 text-base font-bold leading-[1.14] ${t.text}`}>
        <t.Icon className="size-5 shrink-0" aria-hidden="true" />
        {title}
      </p>
      <div className="w-full text-base leading-[1.37] text-foreground">{children}</div>
      {action}
    </div>
  );
}

/** Green toast at the bottom of the page, as after mapping users. Closes itself after 4 seconds. */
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

/**
 * The proximity supervisor's side menu: their work (the registers they check) and their own attendance
 * are two separate places, as "My Team" and "Me" are in HR products. Each link carries its own status.
 */
function SupervisorSideNav() {
  const store = useSupervisorStore();
  const open = PERIODS.flatMap((p) => SUP_REGISTERS.flatMap((r) => (statusOf(store, r, p).state === "approved" ? [] : issuesOf(store, r, p)))).length;
  const today = ownDays(store).find((d) => d.n === TODAY)?.rec;
  const onMe = useLocation().pathname.includes("/supervisor/me");
  const link = ({ isActive }) =>
    `flex items-start gap-3 rounded-md border-l-[3px] px-3 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
      isActive ? "border-primary bg-[#FBEEE8] font-bold text-[#A84009]" : "border-transparent font-medium text-[#363636] hover:bg-muted"
    }`;
  return (
    <aside className="w-60 shrink-0 border-r border-border bg-card px-3 py-4">
      <div className="flex items-center gap-3 px-2 pb-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#FBEEE8] text-primary" aria-hidden="true">
          <UserRound className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="font-condensed text-lg font-bold leading-tight text-heading">{SUPERVISOR.name}</p>
          <p className="text-xs text-muted-foreground">{SUPERVISOR.role}</p>
        </div>
      </div>
      <nav aria-label="Proximity supervisor" className="grid gap-1 border-t border-border pt-3">
        <NavLink to="/supervisor" className={() => link({ isActive: !onMe })}>
          <ClipboardList className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">
            My Work
            <span className="block text-xs font-normal text-muted-foreground">{open ? `${open} ${open === 1 ? "day" : "days"} to judge` : "Nothing to judge"}</span>
          </span>
          {open > 0 && <span className="rounded-full bg-[#B91900] px-2 py-0.5 text-xs font-bold text-white">{open}</span>}
        </NavLink>
        <NavLink to="/supervisor/me" className={link}>
          <CalendarCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">
            My Attendance
            <span className="block text-xs font-normal text-muted-foreground">
              {!today ? "Not checked in today" : today.out ? `Checked out ${today.out}` : `Checked in ${today.in}`}
            </span>
          </span>
        </NavLink>
      </nav>
    </aside>
  );
}

/** Page frame for every proximity supervisor screen: side menu on the left, the page on the right. */
export function SupervisorLayout({ children }) {
  return (
    <div className="flex min-w-0 flex-1">
      <SupervisorSideNav />
      <main className="min-w-0 flex-1 bg-muted/40 px-6 pb-12 pt-6">
        <div className="flex w-full flex-col gap-4">{children}</div>
      </main>
    </div>
  );
}
