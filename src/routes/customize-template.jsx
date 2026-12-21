import { Fragment, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, ChevronDown, ChevronUp, CircleAlert, Plus, X } from "lucide-react";
import { AppShell, Breadcrumb, FlowFooter } from "@/components/app-shell";
import { AREA_LEVELS, areaOptions, countOf, emptyAreas, levelTotal, levelsOf, setArea } from "@/lib/boundaries";
import { Checkbox, RadioDot, backButtonClass, primaryButtonClass } from "@/components/flow-controls";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { attendanceActions, getRegisters, getState } from "@/lib/attendance-store";
import { InfoTooltip } from "@/components/info-tooltip";
import { ChipMultiSelect } from "@/components/chip-multiselect";
import { faceGap, oneFaceCheck } from "@/lib/face-checks";
import { hasGeneratedRegisters } from "./attendance-home";
import { AlertCard, Dropdown as DigitDropdown, TooltipWrapper } from "@egovernments/digit-ui-components";

export const BOUNDARY_LEVELS = [
  { label: "State", count: "1 state" },
  { label: "LGA", count: "6 LGAs" },
  { label: "Ward", count: "14 wards" },
  { label: "Settlement", count: "96 settlements" },
];

export const FREQUENCIES = [
  { label: "Once a day", chip: "One register with a single attendance session" },
  { label: "Twice a day", chip: "One register with 2 attendance sessions" },
];

/** Events configured in the console. Dates are the sample campaign's. */
const CONSOLE_EVENTS = [
  { name: "Distribution", from: "2026-07-01", to: "2026-07-07" },
  { name: "Training", from: "2026-06-26", to: "2026-06-28" },
  { name: "Independent monitoring", from: "2026-07-03", to: "2026-07-05" },
  { name: "LQAS", from: "2026-07-08", to: "2026-07-09" },
];

/** System roles (the same list as the User Role dropdown in the user mapping file), each assigned to a boundary level in the microplan. */
export const MICROPLAN_ROLES = [
  { name: "Distributor", people: 188, level: "Settlement" },
  { name: "Transit post vaccinator", people: 20, level: "Settlement" },
  { name: "Registrar", people: 24, level: "Settlement" },
  { name: "Health facility worker", people: 30, level: "Settlement" },
  { name: "Warehouse manager", people: 6, level: "Settlement" },
  { name: "National supervisor", people: 1, level: "State" },
  { name: "District supervisor", people: 6, level: "LGA" },
  { name: "Team supervisor", people: 18, level: "Ward" },
  { name: "Provincial supervisor", people: 1, level: "State" },
  { name: "Dashboard viewer", people: 2, level: "State" },
  { name: "Proximity supervisor", people: 14, level: "Ward" },
  { name: "Campaign supervisor", people: 6, level: "LGA" },
  { name: "Payment editor", people: 2, level: "State" },
  { name: "Payment reviewer", people: 2, level: "State" },
  { name: "Payment approver", people: 1, level: "State" },
  { name: "Field support", people: 24, level: "Settlement" },
];

/** One screen per step; every screen covers all events at once. */
const STEPS = [
  { id: "events", label: "Events" },
  { id: "where", label: "Boundaries" },
  { id: "who", label: "Roles" },
  { id: "marking", label: "Verification" },
  { id: "sessions", label: "Frequency" },
  { id: "record", label: "Timings" },
];

// Working hours, every 30 minutes from 05:00 to 22:00.
const TIMES = Array.from({ length: 35 }, (_, i) => `${String(5 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
// Who records check-out: the name shows in the field, the description under it in the list (like Times a Day).
const RECORDERS = [
  { name: "Attendee", description: "Checks out in the app" },
  { name: "Supervisor", description: "Enters check-out for each person" },
];
// Face check settings, asked per event on Verification when face check is on.
const FACE_MATCH = ["70", "75", "80", "85", "90", "95"];
const FACE_CHECKS = ["1", "2", "3", "4"];
const FACE_DEFAULTS = { faceMatch: "85", faceChecks: "2", faceFrom: "09:00", faceTo: "15:00" };
const faceTimesWrong = (s) => s.face && !oneFaceCheck(s) && !!s.faceFrom && !!s.faceTo && s.faceTo <= s.faceFrom;
// How the two sessions of a twice-a-day event add up to a working day (asked on Frequency).
const FREQ_TABLE = "260px 320px minmax(0,1fr)";
// A function, because req is defined further down this file.
const fullDayHeader = () => req("How is a two-session day counted?");
// Two sessions a day: how they add up to the day's attendance. Each option says what it means for the worker's day.
const FULL_DAY = [
  { name: "Full day only if both sessions are attended", description: "Missing either session makes the day Absent" },
  { name: "Full day if either session is attended", description: "One session is enough for a full day" },
  { name: "Half day for each session attended", description: "One session is a half day, both are a full day" },
];
// Answers saved before the wording changed.
const OLD_FULL_DAY = ["Both sessions, or the day does not count", "Either session counts as a full day", "Each session is half a day"];
const fullDayOf = (v) => (OLD_FULL_DAY.includes(v) ? FULL_DAY[OLD_FULL_DAY.indexOf(v)].name : v ?? FULL_DAY[0].name);
const emptyWindow = () => ({ checkIn: true, opens: "", closes: "", checkOut: true, recorder: "" });
const emptyWindows = () => [emptyWindow(), emptyWindow()];
const newEventSetup = () => ({ levels: [], areas: emptyAreas(), roles: [], face: true, sign: true, ...FACE_DEFAULTS, frequency: "Once a day", windows: emptyWindows(), fullDay: FULL_DAY[0].name });
const sessionCount = (frequency) => (frequency === "Twice a day" ? 2 : 1);
// Check-in and check-out each have a window: it opens, then closes. Check-out opens once check-in has closed.
// A closing time is optional: "No closing time" keeps check-in or check-out open for the rest of the day.
// Check-in and check-out can each be switched off. Check-in has an opening and closing time; check-out says who records it.
const full = (w) => ({ ...emptyWindow(), ...w });
const closesEarly = (raw) => { const w = full(raw); return w.checkIn && !!w.opens && !!w.closes && w.closes <= w.opens; };
// With check-in off there are no check-in times and check-out is off too; the session still stays in the template.
const windowDone = (raw) => { const w = full(raw); return !w.checkIn || (!!w.opens && !!w.closes && !closesEarly(w) && (!w.checkOut || !!w.recorder)); };
const windowsDone = (windows, count) => windows.slice(0, count).every(windowDone);

const levelOrder = (labels) => BOUNDARY_LEVELS.map((l) => l.label).filter((l) => labels.includes(l));
const offeredRoles = (levels) => MICROPLAN_ROLES.filter((r) => levels.includes(r.level));

/** "Same for all events" checkboxes, ticked by default, like "same as current address" on forms. */
const SAME_LABEL = {
  where: "Use the same boundaries for all events",
  who: "Use the same roles for all events",
  marking: "Use the same verification for all events",
  sessions: "Use the same frequency for all events",
  record: "Use the same check-in and check-out times for all events",
};

/**
 * Numbered circles joined by lines, edge to edge with the question box (colours and sizes from the DS Stepper):
 * done = orange circle with a tick, current = orange circle with its number, upcoming = white circle with a grey ring.
 * Lines touch the circles: 4px orange up to the current step, 2px grey after it.
 */
const lineClass = (k, current) => (k <= current ? "h-1 bg-[#C84C0E]" : "h-0.5 bg-[#D6D5D4]");
export function Stepper({ current, onSelect, steps = STEPS }) {
  const last = steps.length - 1;
  return (
    <nav aria-label="Progress" className="mt-5">
      <ol className="grid w-full items-start" style={{ gridTemplateColumns: steps.map((_, i) => (i ? "minmax(24px,1fr) auto" : "auto")).join(" ") }}>
        {steps.map((s, i) => {
          const done = i < current;
          const on = i === current;
          return (
            <Fragment key={s.id}>
              {i > 0 && (
                <li role="presentation" aria-hidden="true" className="relative h-8">
                  <span className={`absolute inset-x-0 top-1/2 -translate-y-1/2 ${lineClass(i, current)}`} />
                </li>
              )}
              <li aria-current={on ? "step" : undefined} className="relative flex flex-col items-center">
                {i > 0 && <span aria-hidden="true" className={`absolute left-0 top-4 -translate-y-1/2 ${lineClass(i, current)}`} style={{ right: "calc(50% + 16px)" }} />}
                {i < last && <span aria-hidden="true" className={`absolute right-0 top-4 -translate-y-1/2 ${lineClass(i + 1, current)}`} style={{ left: "calc(50% + 16px)" }} />}
                {(() => {
                  // Done and current (orange) steps can be opened again; upcoming steps cannot.
                  const Tag = done || on ? "button" : "div";
                  return (
                    <Tag
                      {...(Tag === "button" ? { type: "button", onClick: () => onSelect(i) } : {})}
                      className={`group relative flex flex-col items-center rounded-md outline-offset-4 ${Tag === "button" ? "cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84C0E]" : ""}`}
                    >
                      <span
                        className={`relative flex size-8 items-center justify-center rounded-full text-sm font-semibold ${
                          done || on ? "bg-[#C84C0E] text-white" : "border-2 border-[#D6D5D4] bg-white text-[#707070]"
                        }`}
                      >
                        {done ? <Check className="size-4" strokeWidth={3} aria-hidden="true" /> : i + 1}
                      </span>
                      <span className={`mt-2 whitespace-nowrap text-sm ${on ? "font-bold text-[#0B0C0C]" : done ? "text-[#0B0C0C] group-hover:underline" : "text-[#505A5F]"}`}>
                        {done && <span className="sr-only">Done: </span>}
                        {s.label}
                      </span>
                    </Tag>
                  );
                })()}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}

/** Dropdown with a checkbox for each option and an optional Select All row. */

/** Single-choice dropdown in the same style as the boundary and role dropdowns; opens downward. */
function Select({ label, placeholder = "Select", options, value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const listRef = useRef(null);
  useEffect(() => {
    if (!open) return;
    // The list opens downward over the page; the page itself never scrolls. Long lists (times) start at the chosen value, or at the working morning.
    const list = listRef.current?.firstElementChild;
    const start = list?.querySelector('[aria-selected="true"]') ?? list?.querySelector('[data-value="06:00"]');
    const pinned = list?.querySelector(".sticky");
    if (list && start && start !== pinned) list.scrollTop = start.offsetTop - (pinned?.offsetHeight ?? 0) - 4;
    const onPointer = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative min-w-0">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center justify-between gap-2 rounded-md border bg-card px-3 py-2.5 text-left text-sm ${open ? "border-primary" : "border-[#505A5F]"}`}
      >
        <span className={`truncate ${value ? "text-foreground" : "text-muted-foreground"}`}>{value || placeholder}</span>
        {open ? <ChevronUp className="size-4 shrink-0 text-muted-foreground" /> : <ChevronDown className="size-4 shrink-0 text-muted-foreground" />}
      </button>
      {open && (
        <div ref={listRef} className="pointer-events-none absolute z-40 mt-1 w-full min-w-[140px]">
          <div role="listbox" aria-label={label} className="pointer-events-auto relative max-h-60 overflow-auto rounded-md border border-border bg-card shadow-lg">
            {options.map((o) => (
              <button
                key={o}
                type="button"
                role="option"
                data-value={o}
                aria-selected={value === o}
                onClick={() => {
                  onChange(o);
                  setOpen(false);
                }}
                className={`block w-full px-3 py-2 text-left text-sm hover:bg-muted ${value === o ? "bg-selected-bg font-semibold text-heading" : "text-foreground"} ${
                  /^\d/.test(o) || !options.some((x) => /^\d/.test(x)) ? "" : "sticky top-0 z-10 border-b border-border bg-card font-semibold"
                }`}
              >
                {o}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// The DIGIT dropdown list does not mark the chosen option, so tag it here: the open list belongs to the
// dropdown last clicked or focused, and the item whose name matches that dropdown's value gets "is-selected".
const digitValues = new Map();
let digitOpenId = null;
if (typeof window !== "undefined" && !window.__digitSelectedObserver) {
  // Remember which DIGIT dropdown was last clicked or focused; its list is the one that opens.
  const track = (e) => {
    const input = e.target.closest?.(".digit-dropdown-employee-select-wrap")?.querySelector("input");
    if (input) digitOpenId = input.id;
  };
  document.addEventListener("pointerdown", track, true);
  document.addEventListener("focusin", track, true);
  window.__digitSelectedObserver = new MutationObserver(() => {
    const menu = document.getElementById("jk-dropdown-unique");
    // The open list floats down over the page (and the footer bar); the page itself never scrolls.
    if (menu) menu.style.zIndex = "40";
    const id = digitOpenId;
    if (!menu || !digitValues.has(id)) return;
    const value = digitValues.get(id);
    menu.querySelectorAll(".digit-dropdown-item").forEach((item) => {
      const name = (item.querySelector(".main-option") ?? item).textContent.trim();
      item.classList.toggle("is-selected", !!value && (name === value || name.startsWith(value)));
    });
  });
  window.__digitSelectedObserver.observe(document.body, { childList: true, subtree: true });
}

/** DIGIT dropdown for one choice from a list of plain strings. */
export function DigitSelect({ label, options, value, onChange, width, invalid = false }) {
  // Options are plain strings, or { name, description } to show a second line in the list.
  const items = options.map((o) => (typeof o === "string" ? { code: o, name: o } : { code: o.name, ...o }));
  const described = items.some((o) => o.description);
  const inputId = label.replace(/\W+/g, "-");
  digitValues.set(inputId, value);
  return (
    <div style={{ width }} aria-label={label} role="group" className={invalid ? "[&_.digit-dropdown-select]:!border-[#B91900]" : undefined}>
      <DigitDropdown
        option={items}
        optionKey="name"
        selected={items.find((o) => o.code === value) ?? null}
        select={(o) => onChange(o.code)}
        placeholder="Select"
        t={(x) => x}
        isSearchable={false}
        variant={described ? "nestedtextdropdown" : undefined}
        name={label}
        id={inputId}
      />
    </div>
  );
}

export function MultiSelect({ label, placeholder, options, selected, onChange, selectAll = true, disabled = false }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const listRef = useRef(null);
  const toggleOpen = () => setOpen((o) => !o);
  useEffect(() => {
    if (!open) return;
    // Opens downward and floats over the page (and the footer bar); the page itself never scrolls.
    const onPointer = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const all = selected.length === options.length && options.length > 0;
  const toggle = (v) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : options.map((o) => o.value).filter((x) => x === v || selected.includes(x)));
  return (
    <div ref={ref} className="relative min-w-0 flex-1">
      <button
        type="button"
        aria-label={label}
        onClick={toggleOpen}
        aria-expanded={open}
        disabled={disabled}
        className={`flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2.5 text-left text-sm ${disabled ? "cursor-not-allowed border-[#D6D5D4] bg-[#F3F3F3]" : `bg-card ${open ? "border-primary" : "border-[#505A5F]"}`}`}
      >
        <span className={`truncate ${disabled ? "text-[#505A5F]" : selected.length ? "text-foreground" : "text-muted-foreground"}`}>
          {selected.length ? (selected.length > 3 ? `${selected.length} selected` : selected.join(", ")) : placeholder}
        </span>
        {open ? <ChevronUp className="size-4 shrink-0 text-muted-foreground" /> : <ChevronDown className="size-4 shrink-0 text-muted-foreground" />}
      </button>
      {open && (
        <div ref={listRef} className="pointer-events-none absolute z-40 mt-1 w-full min-w-[240px]">
          <div className="pointer-events-auto max-h-72 overflow-auto rounded-md border border-border bg-card shadow-lg">
          {selectAll && options.length > 1 && (
            <button
              type="button"
              onClick={() => onChange(all ? [] : options.map((o) => o.value))}
              className="flex w-full items-center gap-3 border-b border-border px-3 py-2.5 text-left hover:bg-muted"
            >
              <Checkbox checked={all} indeterminate={!all && selected.length > 0} size="size-4.5" />
              <span className="text-sm font-semibold text-primary">Select All</span>
            </button>
          )}
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => toggle(o.value)}
              className={`flex w-full items-center gap-3 px-3 py-2.5 text-left ${selected.includes(o.value) ? "bg-[#C84C0E] text-white" : "hover:bg-muted"}`}
            >
              <Checkbox checked={selected.includes(o.value)} inverse={selected.includes(o.value)} size="size-4.5" />
              <span className={`text-sm font-semibold ${selected.includes(o.value) ? "text-white" : "text-foreground"}`}>{o.value}</span>
              {o.meta && <span className={`ml-auto shrink-0 text-xs ${selected.includes(o.value) ? "text-white" : "text-muted-foreground"}`}>{o.meta}</span>}
            </button>
          ))}
        </div></div>
      )}
    </div>
  );
}

/** Label column + field column, as on the original Where question. */
function Field({ label, required, tip, children }) {
  return (
    <div className="mt-5 grid gap-2 sm:grid-cols-[216px_minmax(0,1fr)] sm:items-start sm:gap-6">
      <span className="flex items-center gap-1.5 sm:pt-2.5">
        <span className="text-sm font-bold text-foreground">
          {label} {required && <span className="text-[#B91900]">*</span>}
        </span>
        {tip}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function ChoiceRow({ options, value, onChange, label, stacked = false }) {
  const chips = options.some((o) => o.chip);
  return (
    <div role="radiogroup" aria-label={label} className={stacked ? "grid grid-cols-1 gap-3" : chips ? "grid max-w-[640px] grid-cols-2 gap-3" : "flex flex-wrap gap-2"}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex ${stacked ? "items-start" : "items-center"} ${chips ? "gap-3 px-4 py-3" : "gap-2 px-3 py-2"} rounded-md border text-left text-sm font-semibold ${
            value === o.value ? "border-primary bg-selected-bg text-heading" : "border-border bg-card text-foreground hover:border-muted-foreground/30"
          }`}
        >
          <RadioDot selected={value === o.value} className={stacked ? "mt-px" : ""} />
          {o.chip ? (
            <span className="min-w-0">
              <span className="block text-sm font-bold">{o.label}</span>
              <span className="mt-0.5 block text-xs font-normal text-[#505A5F]">{o.chip}</span>
            </span>
          ) : (
            o.label
          )}
        </button>
      ))}
    </div>
  );
}
/** A table with one row per event, as on the Events question. */
export function EventTable({ columns, groups, template, children }) {
  return (
    <div className="mt-5 rounded-md border border-border">
      {groups && (
        <div className="grid gap-x-4 rounded-t-md bg-muted px-4 pt-2.5 text-sm font-bold text-heading" style={{ gridTemplateColumns: template }}>
          {groups.map((g, i) => (
            <span key={i} style={{ gridColumn: `span ${g.span ?? 1}` }} className={g.label ? "border-b border-[#B1B4B6] pb-1" : ""}>
              {g.label}
            </span>
          ))}
        </div>
      )}
      <div className={`grid gap-4 bg-muted px-4 py-2.5 text-sm font-bold text-heading ${groups ? "" : "rounded-t-md"}`} style={{ gridTemplateColumns: template }}>
        {columns.map((c, i) => (
          <span key={i}>{c}</span>
        ))}
      </div>
      {children}
    </div>
  );
}
export function EventRow({ template, children }) {
  return (
    <div className="grid items-start gap-4 border-t border-border px-4 py-2" style={{ gridTemplateColumns: template }}>
      {children}
    </div>
  );
}


/** A "same for all events" checkbox: ticked = one row for all events, unticked = a row per event. */
/** Fills the cells of a switched-off check-in or check-out, so the row never looks half empty. */
function NotRecorded({ what, full = false }) {
  return (
    <span className={`${full ? "col-span-full" : "col-span-full col-start-2"} flex h-10 items-center rounded-md bg-[#F3F3F3] px-3 text-sm text-[#505A5F]`}>
      {`No ${what} for this session`}
    </span>
  );
}

/** Column or field label with a red asterisk for a required answer. */
export const req = (text) => {
  // The asterisk stays on the same line as the last word, so it never wraps alone.
  const words = String(text).split(" ");
  const last = words.pop();
  return (
    <span key={text}>
      {words.length ? `${words.join(" ")} ` : ""}
      <span className="whitespace-nowrap">
        {last}
        <span className="text-[#B91900]" aria-hidden="true">
          {" "}*
        </span>
      </span>
    </span>
  );
};

export function SameCheckbox({ label, checked, onChange }) {
  return (
    // Only the box itself toggles; the row and its text are not clickable.
    <div className={`mt-5 flex w-full items-center gap-3 rounded-md border px-3 py-2 text-left ${checked ? "border-[#F2D5C7] bg-[#FBEEE8]" : "border-[#D6D5D4] bg-[#FAFAFA]"}`}>
      <button type="button" role="checkbox" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className="grid size-6 shrink-0 place-items-center rounded-sm">
        <Checkbox checked={checked} size="size-4" />
      </button>
      <span className="text-base text-[#0B0C0C]">{label}</span>
    </div>
  );
}

/** On/off switch for a yes-or-no setting. */
function Switch({ checked, onChange, label, locked = false, text, disabled = false, lockedTip }) {
  const button = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-disabled={locked || disabled || undefined}
      onClick={() => !locked && !disabled && onChange(!checked)}
      className={`flex items-center gap-2.5 whitespace-nowrap text-sm font-semibold ${disabled ? "text-[#505A5F]" : "text-foreground"} ${locked || disabled ? "cursor-not-allowed" : ""}`}
    >
      <span className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${checked ? (disabled ? "bg-[#E4A88A]" : "bg-[#C84C0E]") : "bg-[#B1B4B6]"}`}>
        <span className={`inline-block size-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5.5" : "translate-x-0.5"}`} />
      </span>
      {text ?? (checked ? "On" : "Off")}
    </button>
  );
  // A locked switch explains itself in a DIGIT tooltip on hover or focus.
  return locked && lockedTip ? (
    <TooltipWrapper content={lockedTip} placement="left" arrow>
      <span className="inline-flex">{button}</span>
    </TooltipWrapper>
  ) : (
    button
  );
}

/** Boundaries step: how the picks turn into registers. */
const WHERE_STEPS = [
  "Pick the levels where registers are needed. Each register covers one boundary at that level.",
  "Under each level, select the particular boundaries where attendance is taken, like which wards in Bauchi. For example, 5 wards make 5 registers.",
];

const BoundaryTip = (
  <InfoTooltip label="What is a boundary level?">
    Boundary levels define how a location is divided and organised into different levels, arranged from the broadest to the most specific.
  </InfoTooltip>
);

const dateClass = "w-full rounded-md border border-[#505A5F] bg-card px-2.5 py-1.5 text-sm text-[#505A5F] focus:border-primary focus:outline-none";

export default function CustomizeTemplate() {
  const [whereInfoOpen, setWhereInfoOpen] = useState(true);
  const navigate = useNavigate();
  // `?step=last` means we came back from the review page: restore the saved answers.
  const [params] = useSearchParams();
  const resuming = params.get("step") !== null;
  // Boundaries step: levels first, a divider, then the boundaries under each level.
  // The earlier one-table layout with the info card is kept behind ?split=0 for comparison.
  const split = params.get("split") !== "0";
  const saved = resuming ? getState().templateEvents ?? [] : [];
  const first = saved[0]?.setup;
  // Events from the console, plus any the admin added and named here (those can be removed).
  const [events, setEvents] = useState(() => [
    ...CONSOLE_EVENTS.map((e) => {
      const s = saved.find((x) => x.name === e.name);
      return s ? { id: e.name, name: e.name, picked: true, from: s.from, to: s.to } : { id: e.name, ...e, picked: false };
    }),
    ...saved.filter((x) => !CONSOLE_EVENTS.some((e) => e.name === x.name)).map((x) => ({ id: `custom-${x.name}`, name: x.name, picked: true, from: x.from, to: x.to, custom: true })),
  ]);
  const addEvent = () => setEvents((prev) => [...prev, { id: `custom-${Date.now()}`, name: "", picked: true, from: "", to: "", custom: true }]);
  // An added event is dropped by unticking it. A ticked one needs a name that no other event has.
  const nameError = (e) => {
    if (!e.custom || !e.picked) return "";
    const name = e.name.trim();
    if (!name) return "Enter a name for this event.";
    return events.some((x) => x.id !== e.id && x.name.trim().toLowerCase() === name.toLowerCase()) ? "An event with this name already exists." : "";
  };
  const [windowInfoOpen, setWindowInfoOpen] = useState(true);
  const [setups, setSetups] = useState(() => Object.fromEntries(saved.map((s) => [s.name, s.setup])));
  // Boundary levels are asked once for the whole template: every register covers one boundary, or a group of boundaries, at these levels.
  const [whereMode, setWhereMode] = useState(() => first?.whereMode ?? "same");
  // The boundaries picked at each level (State, LGA, Ward, Settlement); the levels are the ones with a pick.
  const [sharedAreas, setSharedAreas] = useState(() => (first?.whereMode !== "different" && first?.areas ? first.areas : emptyAreas()));
  const sharedLevels = levelsOf(sharedAreas);
  const [rolesMode, setRolesMode] = useState(() => first?.rolesMode ?? "same");
  const [sharedRoles, setSharedRoles] = useState(() => (first?.rolesMode !== "different" ? first?.roles ?? [] : []));
  // Verification: one set of answers for all events (ticked by default) or a row per event.
  const MARK_KEYS = ["face", "sign", "faceMatch", "faceChecks", "faceFrom", "faceTo"];
  const [markMode, setMarkMode] = useState(() => first?.markMode ?? "same");
  const [sharedMark, setSharedMark] = useState(() => {
    const base = newEventSetup();
    return Object.fromEntries(MARK_KEYS.map((k) => [k, first?.markMode !== "different" && first?.[k] !== undefined ? first[k] : base[k]]));
  });
  const [freqMode, setFreqMode] = useState(() => first?.freqMode ?? "same");
  const [shared, setShared] = useState(() => (first?.freqMode === "same" ? { frequency: first.frequency, fullDay: fullDayOf(first.fullDay) } : { frequency: "Once a day", fullDay: FULL_DAY[0].name }));
  const [recordMode, setRecordMode] = useState(() => first?.recordMode ?? "same");
  const [sharedTimes, setSharedTimes] = useState(() => ({ windows: first?.recordMode === "same" && first.windows ? first.windows : emptyWindows() }));
  const [stepIndex, setStepIndex] = useState(() => (resuming && saved.length ? STEPS.length - 1 : 0));
  const [existsAlertOpen, setExistsAlertOpen] = useState(false);

  const step = STEPS[stepIndex].id;
  const picked = events.filter((e) => e.picked);
  const single = picked.length < 2;
  // Boundary levels are one answer for all events. Roles come from those levels, so they can be the same
  // for every event (ticked by default) or set per event.
  const sameWhere = single || whereMode === "same";
  const sameRoles = single || rolesMode === "same";
  const sameFreq = single || freqMode === "same";
  const sameMark = single || markMode === "same";
  // One marking window for all events only makes sense when every event has the same number of sessions.
  const sameRecord = single || (sameFreq && recordMode === "same");
  const setupOf = (name) => {
    const s = { ...newEventSetup(), ...setups[name] };
    return { ...s, ...(sameWhere ? { levels: sharedLevels, areas: sharedAreas } : { levels: levelsOf(s.areas) }), ...(sameRoles ? { roles: sharedRoles } : {}), ...(sameMark ? sharedMark : {}), ...(sameFreq ? shared : {}), ...(sameRecord ? sharedTimes : {}) };
  };
  // Levels any picked event uses: the roles shared by all events can come from any of them.
  const allLevels = sameWhere ? sharedLevels : levelOrder([...new Set(picked.flatMap((e) => setupOf(e.name).levels))]);
  // The boundaries picked, at the most specific level each event goes down to: "Rishi and Tilden Fulani".
  const deepestPicks = () =>
    picked.flatMap((e) => {
      const a = setupOf(e.name).areas ?? {};
      const deepest = levelsOf(a).at(-1);
      return deepest ? a[deepest].map((name) => ({ level: deepest, name })) : [];
    });
  // The "registers already exist" popup shows only when every boundary picked (level and name) already has a register.
  const allPicksHaveRegisters = () => {
    if (!hasGeneratedRegisters()) return false;
    const have = new Set(getRegisters(getState()).map((r) => `${r.boundary}|${r.boundaryName}`));
    const picks = deepestPicks();
    return picks.length > 0 && picks.every((p) => have.has(`${p.level}|${p.name}`));
  };
  const levelChoices = AREA_LEVELS.map((l) => ({ value: l, meta: countOf(levelTotal(l), l) }));
  const whereRows = sameWhere ? [{ name: single ? picked[0]?.name : "All events", shared: true }] : picked;
  // The levels asked for first; each gets a column of boundary dropdowns. Starts from the levels already picked.
  const [whereLevels, setWhereLevels] = useState(() => levelOrder([...new Set([...levelsOf(sharedAreas), ...saved.flatMap((x) => levelsOf(x.setup?.areas))])]));
  // Shared levels clear boundaries at dropped levels, for all events.
  const keepLevels = (areas, list) => Object.fromEntries(AREA_LEVELS.map((l) => [l, list.includes(l) ? areas?.[l] ?? [] : []]));
  const chooseLevels = (list) => {
    setWhereLevels(list);
    setSharedAreas((a) => keepLevels(a, list));
  };
  // Different per event: each event keeps its own levels (pickLevels) and boundaries.
  const eventLevels = (e) => (e.shared ? whereLevels : setupOf(e.name).pickLevels ?? levelsOf(setupOf(e.name).areas));
  const chooseEventLevels = (name, list) => {
    const areas = keepLevels(setupOf(name).areas, list);
    update(name, { pickLevels: list, areas, levels: levelsOf(areas) });
  };
  // Unticking copies the shared answer to every event; ticking again takes the first event's answer.
  const setWhereSame = (on) => {
    if (on) {
      const f = picked[0] && setupOf(picked[0].name);
      if (f) {
        setWhereLevels(f.pickLevels ?? levelsOf(f.areas));
        setSharedAreas(f.areas ?? emptyAreas());
      }
    } else {
      picked.forEach((e) => update(e.name, { pickLevels: whereLevels, areas: sharedAreas, levels: levelsOf(sharedAreas) }));
    }
    setWhereMode(on ? "same" : "different");
  };
  // Columns: the shared levels, or every level at least one event uses.
  const whereColumns = sameWhere ? whereLevels : levelOrder([...new Set(picked.flatMap((e) => eventLevels(e)))]);
  // Different per event: no lines between the level columns (only after Boundary Level).
  const levelLine = (i) => (i === 0 ? "border-l border-[#D6D5D4]" : "");
  // With no level columns yet, the Boundary Level column takes the rest of the row (repeat(0) is not valid CSS).
  const whereCols = split
    ? `200px repeat(${Math.max(whereColumns.length, 1)}, minmax(0, 1fr))`
    : whereColumns.length ? `200px 260px repeat(${whereColumns.length}, minmax(0, 1fr))` : "200px minmax(260px, 360px) minmax(0, 1fr)";
  const pickedPlaces = (() => {
    const names = [...new Set(deepestPicks().map((p) => p.name))];
    if (names.length <= 3) return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0] ?? "";
    return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  })();
  const update = (name, patch) => setSetups((prev) => ({ ...prev, [name]: { ...newEventSetup(), ...prev[name], ...patch } }));

  // With one marking window for all events, ask for as many windows as the most sessions any event has.
  const sharedCount = Math.max(1, ...picked.map((e) => sessionCount(setupOf(e.name).frequency)));
  const canContinue = (() => {
    switch (step) {
      case "events":
        return picked.length > 0 && picked.every((e) => e.from && e.to && e.to >= e.from) && !events.some((e) => nameError(e));
      case "where":
        return whereRows.every((e) => eventLevels(e).length > 0 && eventLevels(e).every((l) => ((e.shared ? sharedAreas : setupOf(e.name).areas)?.[l] ?? []).length > 0));
      case "who":
        return sameRoles ? sharedRoles.length > 0 : picked.every((e) => setupOf(e.name).roles.length > 0);
      case "record":
        return sameRecord ? windowsDone(sharedTimes.windows, sharedCount) : picked.every((e) => { const x = setupOf(e.name); return windowsDone(x.windows, sessionCount(x.frequency)); });
      case "marking":
        return !picked.some((e) => faceTimesWrong(setupOf(e.name)));
      case "sessions":
        return sameFreq ? !!shared.frequency : picked.every((e) => !!setupOf(e.name).frequency);
      default:
        return true;
    }
  })();

  const confirm = () => {
    const chosen = picked.map((e) => {
      const s = setupOf(e.name);
      const roleLevels = [...new Set(MICROPLAN_ROLES.filter((r) => s.roles.includes(r.name)).map((r) => r.level))];
      const count = sessionCount(s.frequency);
      const sessions = Array.from({ length: count }, (_, i) => ({ name: `Session ${i + 1}`, ...s.windows[i] }));
      return {
        name: e.name,
        from: e.from,
        to: e.to,
        setup: { ...s, scope: "all", some: [], whereMode: sameWhere ? "same" : "different", rolesMode: sameRoles ? "same" : "different", markMode: sameMark ? "same" : "different", freqMode: sameFreq ? "same" : "different", recordMode: sameRecord ? "same" : "different", roleLevels, sessions },
      };
    });
    const levels = levelOrder([...new Set(chosen.flatMap((c) => c.setup.levels))]);
    const frequency = chosen.some((c) => c.setup.frequency === "Twice a day") ? "Twice a day" : "Once a day";
    attendanceActions.setRegisterTemplateOptions({ levels, frequency, events: chosen });
    navigate("/attendance/register-summary");
  };

  const next = () => {
    if (step === "record") return confirm();
    if (step === "where") {
      if (allPicksHaveRegisters()) return setExistsAlertOpen(true);
      // Roles can only come from the levels picked, so drop any that no longer fit.
      setSetups((prev) =>
        Object.fromEntries(
          picked.map((e) => {
            const s = { ...newEventSetup(), ...prev[e.name] };
            const levels = sameWhere ? sharedLevels : s.levels;
            return [e.name, { ...s, roles: s.roles.filter((r) => levels.includes(MICROPLAN_ROLES.find((x) => x.name === r).level)) }];
          }),
        ),
      );
      setSharedRoles((roles) => roles.filter((r) => allLevels.includes(MICROPLAN_ROLES.find((x) => x.name === r).level)));
    }
    setStepIndex((i) => i + 1);
  };

  return (
    <AppShell>
      <main className="min-w-0 flex-1 bg-muted/40 px-6 pb-28 pt-4">
        <div className="w-full">
          <Breadcrumb
            items={[
              { label: "Home", to: "/campaign" },
              { label: "Attendance Setup & Management", to: "/attendance" },
              { label: "Customize your Attendance Register Template" },
            ]}
          />
          <div className="mt-3">
            <h1 className="font-condensed text-3xl font-bold text-heading">Customize your Attendance Register Template</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Customize your attendance register template by selecting the boundary levels and attendance frequency.
            </p>
          </div>

          <Stepper current={stepIndex} onSelect={setStepIndex} />

          <div className="mt-5">
            <div className="rounded-lg border border-border bg-card px-8 py-6">
              {step === "events" && (
                <>
                  <h2 className="text-2xl font-bold text-heading">Which events need attendance?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Pick each event that needs an attendance register and set its start and end dates.</p>
                  <EventTable columns={["Event", req("Start date"), req("End date"), ""]} template="260px 170px 170px minmax(0,1fr)">
                    {events.map((e) => {
                      const set = (patch) => setEvents((prev) => prev.map((x) => (x.id === e.id ? { ...x, ...patch } : x)));
                      // The empty-name message waits until the field has been left; Next stays off either way.
                      const error = e.name.trim() || e.touched ? nameError(e) : "";
                      return (
                        <EventRow key={e.id} template="260px 170px 170px minmax(0,1fr)">
                          {e.custom ? (
                            <div className="flex items-start gap-3">
                              <button type="button" role="checkbox" aria-checked={e.picked} aria-label={`Add ${e.name || "this event"} to the template`} onClick={() => set({ picked: !e.picked })} className="mt-2.5">
                                <Checkbox checked={e.picked} size="size-4.5" />
                              </button>
                              <div className="min-w-0 flex-1">
                                <input
                                  type="text"
                                  aria-label="Event name"
                                  aria-invalid={!!error || undefined}
                                  aria-describedby={error ? `${e.id}-error` : undefined}
                                  placeholder="Event name"
                                  value={e.name}
                                  onChange={(ev) => set({ name: ev.target.value })}
                                  onBlur={() => set({ touched: true })}
                                  className={`${dateClass} ${error ? "!border-[#B91900]" : ""}`}
                                />
                                {error && <p id={`${e.id}-error`} className="mt-1 text-xs text-[#B91900]">{error}</p>}
                              </div>
                            </div>
                          ) : (
                            <button type="button" onClick={() => set({ picked: !e.picked })} className="flex items-center gap-3 self-center text-left">
                              <Checkbox checked={e.picked} size="size-4.5" />
                              <span className="text-sm font-semibold text-foreground">{e.name}</span>
                            </button>
                          )}
                          {e.picked ? (
                            <>
                              <input type="date" aria-label={`${e.name} start date`} value={e.from} onChange={(ev) => set({ from: ev.target.value })} className={dateClass} />
                              <input type="date" aria-label={`${e.name} end date`} value={e.to} min={e.from} onChange={(ev) => set({ to: ev.target.value })} className={dateClass} />
                            </>
                          ) : (
                            <span className="col-span-2 self-center">
                              <span className="inline-block rounded-xs bg-muted px-2 py-1 text-xs font-semibold text-foreground">Not added to template</span>
                            </span>
                          )}
                          <span />
                        </EventRow>
                      );
                    })}
                  </EventTable>
                  <button
                    type="button"
                    onClick={addEvent}
                    className="mt-4 inline-flex items-center gap-2 rounded-md border border-primary bg-white px-4 py-2 text-sm font-medium text-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <Plus className="size-4" aria-hidden="true" /> Add Event
                  </button>
                </>
              )}

              {step === "where" && (
                <>
                  <h2 className="text-2xl font-bold text-heading">Where will attendance be taken?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Choose the boundaries where a supervisor marks attendance for their workers.</p>
                  {/* How registers are made, as steps like the upload page. Shown until a level is picked. */}
                  {!split && whereInfoOpen && whereRows.every((e) => eventLevels(e).length === 0) && (
                    <div className="relative mt-4">
                      <AlertCard
                        variant="default"
                        label="Each boundary you choose becomes an attendance register"
                        style={{ maxWidth: "none" }}
                        additionalElements={[
                          <ol key="steps" className="list-decimal space-y-1 pl-5 pr-6 text-sm text-[#363636]">
                            {WHERE_STEPS.map((text) => (
                              <li key={text}>{text}</li>
                            ))}
                          </ol>,
                        ]}
                      />
                      <button
                        type="button"
                        onClick={() => setWhereInfoOpen(false)}
                        aria-label="Close info"
                        className="absolute right-3 top-3 rounded-sm p-1 text-[#363636] hover:bg-black/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                  {!single && <SameCheckbox label={SAME_LABEL.where} checked={whereMode === "same"} onChange={setWhereSame} />}
                  {split && (
                    <>
                      <h3 className="mt-6 text-lg font-bold text-heading">Which levels?</h3>
                      <p className="mt-1 text-sm text-muted-foreground">Pick the levels where registers are needed. Each register covers one boundary at that level.</p>
                      <div className="mt-4 overflow-visible rounded-md border border-[#D6D5D4]">
                        <div className="grid rounded-t-md bg-muted text-sm font-bold text-heading" style={{ gridTemplateColumns: "200px minmax(260px, 360px)" }}>
                          <span className="px-4 py-2.5">Event</span>
                          <span className="border-l border-[#D6D5D4] px-4 py-2.5">
                            Boundary Level <span className="text-[#B91900]">*</span>
                          </span>
                        </div>
                        {whereRows.map((e) => {
                          const who = e.shared && !single ? "all events" : e.name;
                          return (
                            <div key={e.name} className="grid border-t border-[#D6D5D4]" style={{ gridTemplateColumns: "200px minmax(260px, 360px)" }}>
                              <span className="px-4 py-4 text-sm font-semibold text-[#363636]">{e.name}</span>
                              <div className="border-l border-[#D6D5D4] px-3 py-2">
                                <ChipMultiSelect
                                  id={e.shared ? "where-levels" : `where-levels-${e.name.replace(/\W+/g, "-")}`}
                                  label={`Boundary levels for ${who}`}
                                  placeholder="Select boundary levels"
                                  options={levelChoices}
                                  selected={eventLevels(e)}
                                  onChange={(list) => (e.shared ? chooseLevels(list) : chooseEventLevels(e.name, list))}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <hr className="mt-8 border-[#D6D5D4]" />
                      <h3 className="mt-6 text-lg font-bold text-heading">Which boundaries?</h3>
                      <p className="mt-1 text-sm text-muted-foreground">Under each level, select the particular boundaries where attendance is taken, like which wards in Bauchi. For example, 5 wards make 5 registers.</p>
                      {whereColumns.length === 0 && (
                        <p className="mt-4 rounded-md border border-dashed border-[#D6D5D4] px-4 py-6 text-center text-sm text-muted-foreground">Pick a level above to select its boundaries here.</p>
                      )}
                    </>
                  )}
                  {/* Same table either way: one "All events" row when the box is ticked, one row per event when it is not. */}
                  {(!split || whereColumns.length > 0) && (
                    <div className="mt-6 overflow-visible rounded-md border border-[#D6D5D4]">
                      <div className="grid rounded-t-md bg-muted text-sm font-bold text-heading" style={{ gridTemplateColumns: whereCols }}>
                        <span className="px-4 py-2.5">Event</span>
                        {!split && (
                          <span className="flex items-center gap-1.5 border-l border-[#D6D5D4] px-4 py-2.5">
                            Boundary Level <span className="text-[#B91900]">*</span> {BoundaryTip}
                          </span>
                        )}
                        {whereColumns.map((l, i) => (
                          <span key={l} className={`${levelLine(i)} px-4 py-2.5`}>
                            {l} <span className="text-[#B91900]">*</span>
                          </span>
                        ))}
                      </div>
                      {whereRows.map((e) => {
                        const areas = e.shared ? sharedAreas : setupOf(e.name).areas;
                        const levels = eventLevels(e);
                        const pick = (level, list) => {
                          const next = setArea(areas, level, list);
                          return e.shared ? setSharedAreas(next) : update(e.name, { areas: next, levels: levelsOf(next) });
                        };
                        const who = e.shared && !single ? "all events" : e.name;
                        return (
                          <div key={e.name} className="grid border-t border-[#D6D5D4]" style={{ gridTemplateColumns: whereCols }}>
                            <span className="px-4 py-4 text-sm font-semibold text-[#363636]">{e.name}</span>
                            {!split && <div className="border-l border-[#D6D5D4] px-3 py-2">
                              <ChipMultiSelect
                                id={e.shared ? "where-levels" : `where-levels-${e.name.replace(/\W+/g, "-")}`}
                                label={`Boundary levels for ${who}`}
                                placeholder="Select boundary levels"
                                options={levelChoices}
                                selected={levels}
                                onChange={(list) => (e.shared ? chooseLevels(list) : chooseEventLevels(e.name, list))}
                              />
                            </div>}
                            {whereColumns.map((l, i) =>
                              levels.includes(l) ? (
                                <div key={l} className={`${levelLine(i)} px-3 py-2`}>
                                  <ChipMultiSelect
                                    id={`where-${l}-${e.name.replace(/\W+/g, "-")}`}
                                    label={`${l} for ${who}`}
                                    placeholder={`Search ${countOf(levelTotal(l), l)}`}
                                    options={areaOptions(l)}
                                    selected={areas?.[l] ?? []}
                                    onChange={(list) => pick(l, list)}
                                  />
                                </div>
                              ) : (
                                <span key={l} className={`${levelLine(i)} px-4 py-4 text-sm text-[#505A5F]`} aria-label={`${l} not used for ${e.name}`}>
                                  —
                                </span>
                              ),
                            )}
                          </div>
                        );
                      })}
                      {/* Total picked, broken down by level. */}
                      {whereColumns.length > 0 && (
                        <div className="grid rounded-b-md border-t border-[#D6D5D4] bg-muted text-sm" style={{ gridTemplateColumns: whereCols }} aria-live="polite">
                          <span className="px-4 py-2.5 font-bold text-heading">
                            Total selected: {whereRows.reduce((n, e) => n + whereColumns.reduce((m, l) => m + ((e.shared ? sharedAreas : setupOf(e.name).areas)?.[l]?.length ?? 0), 0), 0)}
                          </span>
                          {!split && <span className="border-l border-[#D6D5D4]" />}
                          {whereColumns.map((l, i) => {
                            const n = whereRows.reduce((sum, e) => sum + ((e.shared ? sharedAreas : setupOf(e.name).areas)?.[l]?.length ?? 0), 0);
                            return (
                              <span key={l} className={`${levelLine(i)} px-4 py-2.5 text-foreground`}>
                                {n ? countOf(n, l) : "None"}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {step === "who" && (
                <>
                  <h2 className="text-2xl font-bold text-heading">Whose attendance is taken?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Pick the roles whose attendance is recorded at each event.</p>
                  {!single && <SameCheckbox label={SAME_LABEL.who} checked={rolesMode === "same"} onChange={(on) => setRolesMode(on ? "same" : "different")} />}
                  <div>
                    <EventTable columns={["Event", req("Roles")]} template="260px 360px">
                      {(sameRoles ? [{ name: single ? picked[0]?.name : "All events", shared: true }] : picked).map((e) => {
                        const levels = e.shared ? allLevels : setupOf(e.name).levels;
                        return (
                          <EventRow key={e.name} template="260px 360px">
                            <span className="pt-2.5 text-sm font-semibold text-foreground">{e.name}</span>
                            <ChipMultiSelect
                              id={e.shared ? "roles-all" : `roles-${e.name.replace(/\W+/g, "-")}`}
                              label={e.shared ? "Roles for all events" : `Roles for ${e.name}`}
                              placeholder="Select roles"
                              options={offeredRoles(levels).map((r) => ({ value: r.name, meta: `${r.people} ${r.people === 1 ? "user" : "users"}` }))}
                              selected={e.shared ? sharedRoles : setupOf(e.name).roles}
                              onChange={(roles) => (e.shared ? setSharedRoles(roles) : update(e.name, { roles }))}
                            />
                          </EventRow>
                        );
                      })}
                    </EventTable>
                  </div>
                </>
              )}

              {step === "marking" && (
                <>
                  <h2 className="text-2xl font-bold text-heading">How is attendance confirmed?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Choose whether the template asks for a face check, a signature, or both in each event.</p>
                  {!single && <SameCheckbox label={SAME_LABEL.marking} checked={markMode === "same"} onChange={(on) => setMarkMode(on ? "same" : "different")} />}
                  {/* Same look as the check-in / check-out table: full width, every title on one line. */}
                  <div className="mt-5 overflow-x-auto rounded-md border border-border">
                    <table className="w-full border-collapse text-left">
                      <thead className="bg-muted text-sm font-bold tracking-tight text-heading">
                        <tr>
                          {[
                            "Event",
                            "Face check",
                            req("Face match needed (%)"),
                            req("Face checks per day"),
                            req("First face check at"),
                            req("Last face check at"),
                            "Wait between face checks",
                            "PIN if face does not match",
                          ].map((h, k) => (
                            <th key={k} scope="col" className="whitespace-nowrap px-2 py-3 font-bold first:pl-3">
                              {h}
                            </th>
                          ))}
                          <th scope="col" className="whitespace-nowrap border-l border-border px-3 py-3 font-bold">Signature</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(sameMark ? [{ name: single ? picked[0]?.name : "All events", shared: true }] : picked).map((e) => {
                          const s = e.shared ? { ...newEventSetup(), ...sharedMark } : setupOf(e.name);
                          const at = e.shared ? "for all events" : `for ${e.name}`;
                          const setMark = (patch) => (e.shared ? setSharedMark((x) => ({ ...x, ...patch })) : update(e.name, patch));
                          const cell = "px-2 py-2.5 align-top";
                          return (
                            <tr key={e.name} className="border-t border-border">
                              <th scope="row" className="whitespace-nowrap py-2.5 pl-3 pr-2 text-left align-top text-sm font-semibold text-foreground"><span className="flex h-10 items-center">{e.name}</span></th>
                              <td className={cell}>
                                {/* At least one check stays on: turning one off locks the other on. */}
                                <div className="flex h-10 items-center"><Switch label={`Face check ${at}`} checked={s.face} locked={!s.sign} lockedTip="At least one verification mode is needed." onChange={(face) => setMark({ face })} /></div>
                              </td>
                              {s.face ? (
                                <>
                                  <td className={cell}><DigitSelect label={`Face match needed (%) ${at}`} options={FACE_MATCH} value={s.faceMatch} onChange={(faceMatch) => setMark({ faceMatch })} /></td>
                                  <td className={cell}><DigitSelect label={`Face checks per day ${at}`} options={FACE_CHECKS} value={s.faceChecks} onChange={(faceChecks) => setMark({ faceChecks })} /></td>
                                  <td className={cell}><DigitSelect label={oneFaceCheck(s) ? `Face check at ${at}` : `First face check at ${at}`} options={TIMES} value={s.faceFrom} onChange={(faceFrom) => setMark({ faceFrom })} /></td>
                                  <td className={cell}>
                                    {oneFaceCheck(s) ? (
                                      <span className="flex h-10 min-w-[150px] items-center whitespace-nowrap rounded-md bg-[#F3F3F3] px-3 text-sm text-[#363636]">Not needed</span>
                                    ) : (
                                      <>
                                        <DigitSelect label={`Last face check at ${at}`} options={TIMES} value={s.faceTo} onChange={(faceTo) => setMark({ faceTo })} invalid={faceTimesWrong(s)} />
                                        {faceTimesWrong(s) && (
                                          <p role="alert" className="mt-1 flex items-center gap-1 text-xs text-[#B91900]">
                                            <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" /> Must be later than the first check.
                                          </p>
                                        )}
                                      </>
                                    )}
                                  </td>
                                  <td className={cell}>
                                    {/* Worked out from the checks a day and the first and last check; not asked. */}
                                    <span className="flex h-10 min-w-[150px] items-center whitespace-nowrap rounded-md bg-[#F3F3F3] px-3 text-sm text-[#363636]">
                                      {oneFaceCheck(s) ? "Not needed" : faceGap(s) ? `Every ${faceGap(s)}` : "—"}
                                    </span>
                                  </td>
                                  <td className={cell}>
                                    {/* Can't be changed: anyone whose face does not match can always use their PIN. */}
                                    <div className="flex h-10 items-center"><Switch label={`PIN if face does not match ${at}, always on`} checked disabled text="Always on" onChange={() => {}} /></div>
                                  </td>
                                </>
                              ) : (
                                <td colSpan={6} className={cell}>
                                  <span className="flex h-10 items-center rounded-md bg-[#F3F3F3] px-3 text-sm text-[#505A5F]">No face check for this event</span>
                                </td>
                              )}
                              <td className="border-l border-border px-3 py-2.5 align-top">
                                <div className="flex h-10 items-center"><Switch label={`Signature ${at}`} checked={s.sign} locked={!s.face} lockedTip="At least one verification mode is needed." onChange={(sign) => setMark({ sign })} /></div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {step === "sessions" && (
                <>
                  <h2 className="text-2xl font-bold text-heading">How many times a day is attendance taken?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Choose how many times a day workers are marked present or absent.</p>
                  {!single && <SameCheckbox label={SAME_LABEL.sessions} checked={freqMode === "same"} onChange={(on) => setFreqMode(on ? "same" : "different")} />}
                  {sameFreq && (
                    <div>
                      <EventTable columns={["Event", req("Frequency"), shared.frequency === "Twice a day" ? fullDayHeader() : ""]} template={FREQ_TABLE}>
                        <EventRow template={FREQ_TABLE}>
                          <span className="self-center text-sm font-semibold text-foreground">{single ? picked[0]?.name : "All events"}</span>
                          <DigitSelect label={"Times a day for all events"} options={FREQUENCIES.map((f) => ({ name: f.label, description: f.chip }))} value={shared.frequency} onChange={(frequency) => setShared((x) => ({ ...x, frequency }))} width={320} />
                          {shared.frequency === "Twice a day" ? <DigitSelect label={"How a two-session day is counted for all events"} options={FULL_DAY} value={fullDayOf(shared.fullDay)} onChange={(fullDay) => setShared((x) => ({ ...x, fullDay }))} width={360} /> : <span />}
                        </EventRow>
                      </EventTable>
                    </div>
                  )}
                  {!sameFreq && (
                    <div>
                    <EventTable columns={["Event", req("Frequency"), picked.some((e) => setupOf(e.name).frequency === "Twice a day") ? fullDayHeader() : ""]} template={FREQ_TABLE}>
                      {picked.map((e) => {
                        const s = setupOf(e.name);
                        return (
                          <EventRow key={e.name} template={FREQ_TABLE}>
                            <span className="self-center text-sm font-semibold text-foreground">{e.name}</span>
                            <DigitSelect label={`Times a day for ${e.name}`} options={FREQUENCIES.map((f) => ({ name: f.label, description: f.chip }))} value={s.frequency} onChange={(frequency) => update(e.name, { frequency })} width={320} />
                            {s.frequency === "Twice a day" ? <DigitSelect label={`How a two-session day is counted for ${e.name}`} options={FULL_DAY} value={fullDayOf(s.fullDay)} onChange={(fullDay) => update(e.name, { fullDay })} width={360} /> : <span />}
                          </EventRow>
                        );
                      })}
                    </EventTable>
                    </div>
                  )}
                </>
              )}

              {step === "record" && (
                <>
                  <h2 className="text-2xl font-bold text-heading">When do check-in and check-out happen?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Set the check-in time and who records check-out for each session.</p>
                  {windowInfoOpen && (
                    <div className="relative mt-4">
                      <AlertCard variant="default" label="Info" style={{ maxWidth: "none" }} text="Attendance can be marked only while the check-in window is open. Once the window closes, attendance can no longer be marked for that session." textStyle={{ color: "#363636", paddingRight: "2rem" }} />
                      <button
                        type="button"
                        onClick={() => setWindowInfoOpen(false)}
                        aria-label="Close info"
                        className="absolute right-3 top-3 rounded-sm p-1 text-[#363636] hover:bg-black/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                  {!single && sameFreq && <SameCheckbox label={SAME_LABEL.record} checked={recordMode === "same"} onChange={(on) => setRecordMode(on ? "same" : "different")} />}
                  <div>
                    {(() => {
                      const targets = sameRecord ? [{ name: single ? picked[0]?.name : "All events", shared: true }] : picked;
                      const countOf = (e) => (e.shared ? sharedCount : sessionCount(setupOf(e.name).frequency));
                      const twice = targets.some((e) => countOf(e) > 1);
                      const lead = twice ? "150px 90px" : "150px";
                      const cols = `${lead} auto auto minmax(0,1fr)`;
                      const inBlock = "grid grid-cols-[112px_120px_120px] items-center gap-x-3 gap-y-1 py-2.5";
                      const outBlock = "grid grid-cols-[120px_250px] items-center gap-x-3 gap-y-1 border-l border-border py-2.5 pl-6";
                      return (
                        <div className="mt-5 rounded-md border border-border">
                          <div className="grid items-stretch gap-x-6 rounded-t-md bg-muted px-4 text-sm font-bold text-heading" style={{ gridTemplateColumns: cols }}>
                            <span className="self-center">Event</span>
                            {twice && <span className="self-center">Session</span>}
                            <div className={`${inBlock} content-center`}>
                              <span>Check-in</span>
                              {req("Check-in opens")}
                              {req("Check-in closes")}
                            </div>
                            <div className={`${outBlock} content-center`}>
                              <span>Check-out</span>
                              {req("Who records check-out")}
                            </div>
                            <span />
                          </div>
                          {targets.flatMap((e) => {
                            const x = e.shared ? sharedTimes : setupOf(e.name);
                            const setWindow = (i, patch) => {
                              const windows = x.windows.map((w, k) => (k === i ? { ...w, ...patch } : w));
                              return e.shared ? setSharedTimes((prev) => ({ ...prev, windows })) : update(e.name, { windows });
                            };
                            const suffix = e.shared ? "for all events" : `for ${e.name}`;
                            return x.windows.slice(0, countOf(e)).map(full).map((w, i) => {
                              const name = `Session ${i + 1}`;
                              const at = twice ? `${name} ${suffix}` : suffix;
                              return (
                                <div key={`${e.name}-${i}`} className={`grid items-stretch gap-x-6 px-4 ${i === 0 ? "border-t border-border" : ""}`} style={{ gridTemplateColumns: cols }}>
                                  <span className="self-center py-2.5 text-sm font-semibold text-foreground">
                                    {i === 0 ? e.name : ""}
                                    {i === 0 && (!e.shared || sameFreq) && (
                                      <span className="mt-0.5 block text-xs font-normal text-[#505A5F]">{e.shared ? shared.frequency : setupOf(e.name).frequency}</span>
                                    )}
                                  </span>
                                  {twice && (
                                    <span className="self-center text-sm text-foreground">
                                      {name}
                                    </span>
                                  )}
                                  <div className={inBlock}>
                                    <Switch label={`Record check-in ${at}`} checked={w.checkIn} onChange={(checkIn) => setWindow(i, checkIn ? { checkIn, checkOut: true } : { checkIn, checkOut: false })} />
                                    {w.checkIn ? (
                                      <>
                                        <DigitSelect label={`Check-in opens ${at}`} options={TIMES} value={w.opens} onChange={(opens) => setWindow(i, { opens })} />
                                        <DigitSelect label={`Check-in closes ${at}`} options={TIMES} value={w.closes} onChange={(closes) => setWindow(i, { closes })} invalid={closesEarly(w)} />
                                        {closesEarly(w) && (
                                          <p role="alert" className="col-span-2 col-start-2 flex items-center gap-1 text-xs text-[#B91900]">
                                            <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" /> Check-in must close after it opens.
                                          </p>
                                        )}
                                      </>
                                    ) : (
                                      <NotRecorded what="check-in" />
                                    )}
                                  </div>
                                  <div className={outBlock}>
                                    {w.checkIn ? <Switch label={`Record check-out ${at}`} checked={w.checkOut} onChange={(checkOut) => setWindow(i, { checkOut })} /> : null}
                                    {!w.checkIn ? (
                                      <NotRecorded what="check-out" full />
                                    ) : w.checkOut ? (
                                      <DigitSelect label={`Check-out recorded by ${at}`} options={RECORDERS} value={w.recorder} onChange={(recorder) => setWindow(i, { recorder })} />
                                    ) : (
                                      <NotRecorded what="check-out" />
                                    )}
                                  </div>
                                  <span />
                                </div>
                              );
                            });
                          })}
                        </div>
                      );
                    })()}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </main>

      <FlowFooter>
        {stepIndex > 0 ? (
          <button onClick={() => setStepIndex((i) => i - 1)} className={backButtonClass}>
            Back
          </button>
        ) : (
          <Link to="/attendance" className={backButtonClass}>
            Back
          </Link>
        )}
        <button disabled={!canContinue} onClick={next} className={primaryButtonClass}>
          {step === "record" ? "Review Template" : "Next"}
        </button>
      </FlowFooter>
      <Dialog open={existsAlertOpen} onOpenChange={setExistsAlertOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-[40rem] gap-0 bg-white p-6 text-center sm:rounded-lg">
          <svg viewBox="0 0 24 24" className="mx-auto size-12" aria-hidden="true">
            <path d="M12 2.5 22.5 21h-21L12 2.5Z" fill="#B91900" />
            <path d="M12 9v5.5" stroke="white" strokeWidth="2.2" strokeLinecap="square" />
            <path d="M12 17.2v1.4" stroke="white" strokeWidth="2.2" strokeLinecap="square" />
          </svg>
          <DialogTitle className="mt-3 text-2xl font-bold leading-tight text-heading">Registers already exist for these boundaries</DialogTitle>
          <DialogDescription className="mt-2 text-base leading-relaxed text-foreground">
            Attendance registers have already been created for <strong className="font-semibold">{pickedPlaces}</strong>. To view or edit the existing
            register, go to <strong className="font-semibold">Manage Attendance Register</strong>. You can also continue to create a new register; it will be
            generated with a <strong className="font-semibold">new Register ID</strong>.
          </DialogDescription>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => navigate("/attendance/registers")}
              className="h-10 rounded-sm border border-primary bg-white px-4 text-sm font-medium text-primary transition-colors hover:bg-primary/5"
            >
              Go to Manage Attendance Register
            </button>
            <button
              onClick={() => {
                setExistsAlertOpen(false);
                setStepIndex((i) => i + 1);
              }}
              className="h-10 rounded-sm bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:brightness-95"
            >
              Continue Creating New Register
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
