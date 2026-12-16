import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { AppShell, Breadcrumb, FlowFooter } from "@/components/app-shell";
import { Checkbox, RadioDot, backButtonClass, primaryButtonClass } from "@/components/flow-controls";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { attendanceActions, getState } from "@/lib/attendance-store";
import { InfoTooltip } from "@/components/info-tooltip";
import { BeforeYouBegin, REGISTER_STEPS } from "@/components/before-you-begin";
import { SAMPLE_AREAS } from "@/lib/templates";
import { hasGeneratedRegisters } from "./attendance-home";

export const BOUNDARY_LEVELS = [
  { label: "State", count: "1 state" },
  { label: "LGA", count: "6 LGAs" },
  { label: "Ward", count: "14 wards" },
  { label: "Settlement", count: "96 settlements" },
];

export const FREQUENCIES = [
  { label: "Once a day", chip: "One register with a single attendance session" },
  { label: "Twice a day", chip: "One register with multiple attendance sessions" },
];

/** Events configured in the console. Dates are the sample campaign's. */
const CONSOLE_EVENTS = [
  { name: "Distribution", from: "2026-07-01", to: "2026-07-07" },
  { name: "Training", from: "2026-06-26", to: "2026-06-28" },
  { name: "Independent monitoring", from: "2026-07-03", to: "2026-07-05" },
  { name: "LQAS", from: "2026-07-08", to: "2026-07-09" },
  { name: "Supervision", from: "", to: "" },
  { name: "Warehouse", from: "", to: "" },
];

/** Roles from the microplan, each already assigned to a boundary level there. */
const MICROPLAN_ROLES = [
  { name: "Distributor", kind: "Frontline", people: 188, level: "Settlement" },
  { name: "Social mobiliser", kind: "Frontline", people: 46, level: "Settlement" },
  { name: "Recorder", kind: "Frontline", people: 24, level: "Settlement" },
  { name: "Field support", kind: "Support", people: 24, level: "Settlement" },
  { name: "Warehouse staff", kind: "Support", people: 6, level: "Settlement" },
  { name: "Team supervisor", kind: "Marks others", people: 18, level: "Ward" },
  { name: "Ward supervisor", kind: "Approves", people: 6, level: "LGA" },
  { name: "LGA supervisor", kind: "Approves", people: 1, level: "LGA" },
  { name: "State officer", kind: "Approves", people: 1, level: "State" },
];

const EVENT_QUESTIONS = ["where", "who", "marking", "sessions", "times"];

const newSession = () => ({ name: "", roles: [], in: "", out: "" });
const newEventSetup = () => ({ levels: [], scope: "all", some: [], roles: [], face: true, strict: 85, sign: true, sessions: [newSession()] });

const plural = (n, word) => `${n} ${n === 1 ? word : `${word}s`}`;
const boundaries = (n) => `${n} ${n === 1 ? "boundary" : "boundaries"}`;
/** "A", "A and B", "A, B and C". */
const listText = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
const levelOrder = (labels) => BOUNDARY_LEVELS.map((l) => l.label).filter((l) => labels.includes(l));
const lowestLevel = (levels) => levelOrder(levels).at(-1);
const prettyDate = (iso) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "";
const dateRange = (e) => (e.from === e.to ? prettyDate(e.from) : `${prettyDate(e.from)} to ${prettyDate(e.to)}`);
const toMinutes = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/** Boundaries an event covers at one level: every one, or only those picked at the lowest level. */
function boundariesAt(setup, level) {
  if (setup.scope === "some" && level === lowestLevel(setup.levels)) return setup.some.length;
  return SAMPLE_AREAS[level].length;
}
const boundaryCount = (setup) => setup.levels.reduce((sum, l) => sum + boundariesAt(setup, l), 0);
const offeredRoles = (setup) => MICROPLAN_ROLES.filter((r) => setup.levels.includes(r.level));
/** One register for each boundary, at each picked level where a role taking part works. */
function registerCount(setup) {
  const working = new Set(MICROPLAN_ROLES.filter((r) => setup.roles.includes(r.name)).map((r) => r.level));
  return setup.levels.filter((l) => working.has(l)).reduce((sum, l) => sum + boundariesAt(setup, l), 0);
}
const markingText = (s) =>
  s.face && s.sign ? `Face check (${s.strict}%) and signature` : s.face ? `Face check (${s.strict}%)` : s.sign ? "Signature" : "None";

/** Problems with an event's sessions, as plain lines. Empty when the step can move on. */
function sessionProblems(setup) {
  const problems = [];
  if (setup.sessions.some((s) => !s.name.trim())) problems.push("Give every session a name.");
  if (setup.sessions.some((s) => !s.roles.length)) problems.push("Pick at least one role for every session.");
  const unattended = setup.roles.filter((r) => !setup.sessions.some((s) => s.roles.includes(r)));
  if (unattended.length) problems.push(`Every role must attend a session. Not attending yet: ${listText(unattended)}.`);
  return problems;
}
function timeProblems(setup) {
  const problems = [];
  if (setup.sessions.some((s) => !s.in || !s.out)) return ["Set a check-in and a check-out time for every session."];
  setup.sessions.forEach((s) => {
    if (toMinutes(s.out) <= toMinutes(s.in)) problems.push(`${s.name}: check-out must come after check-in.`);
  });
  const sorted = [...setup.sessions].sort((a, b) => toMinutes(a.in) - toMinutes(b.in));
  for (let i = 1; i < sorted.length; i++) {
    if (toMinutes(sorted[i].in) < toMinutes(sorted[i - 1].out)) problems.push(`${sorted[i - 1].name} and ${sorted[i].name} overlap.`);
  }
  return problems;
}

/** Dropdown with a checkbox for each option and an optional Select All row. */
function MultiSelect({ placeholder, options, selected, onChange, selectAll = true }) {
  const [open, setOpen] = useState(false);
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
  const all = selected.length === options.length;
  const toggle = (v) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : options.map((o) => o.value).filter((x) => x === v || selected.includes(x)));
  return (
    <div ref={ref} className="relative flex-1">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`flex w-full items-center justify-between rounded-md border bg-card px-3 py-2.5 text-left text-sm ${open ? "border-primary" : "border-input"}`}
      >
        <span className={`truncate ${selected.length ? "text-foreground" : "text-muted-foreground"}`}>
          {selected.length ? (selected.length > 4 ? `${selected.length} selected` : selected.join(", ")) : placeholder}
        </span>
        {open ? <ChevronUp className="size-4 shrink-0 text-muted-foreground" /> : <ChevronDown className="size-4 shrink-0 text-muted-foreground" />}
      </button>
      {open && (
        <div className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-md border border-border bg-card shadow-lg">
          {selectAll && (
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
            <button key={o.value} type="button" onClick={() => toggle(o.value)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-muted">
              <Checkbox checked={selected.includes(o.value)} size="size-4.5" />
              <span className="text-sm font-semibold text-foreground">{o.value}</span>
              {o.meta && <span className="ml-auto shrink-0 text-xs text-muted-foreground">{o.meta}</span>}
            </button>
          ))}
        </div>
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
          {label} {required && <span className="text-primary">*</span>}
        </span>
        {tip}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function ChoiceRow({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-3">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={`flex items-center gap-2.5 rounded-md border px-4 py-2.5 text-sm font-semibold ${
            value === o.value ? "border-primary bg-selected-bg text-heading" : "border-border bg-card text-foreground hover:border-muted-foreground/30"
          }`}
        >
          <RadioDot selected={value === o.value} />
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** What the system answers after each step: one plain line under the question. */
function SystemLine({ children }) {
  return <p className="mt-5 rounded-md bg-muted px-4 py-3 text-sm text-foreground">{children}</p>;
}

function Problems({ items }) {
  if (!items.length) return null;
  return (
    <ul className="mt-4 space-y-1 text-sm text-destructive">
      {items.map((p) => (
        <li key={p}>{p}</li>
      ))}
    </ul>
  );
}

const inputClass = "w-full rounded-md border border-input bg-card px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none";

export default function CustomizeTemplate() {
  const navigate = useNavigate();
  // `?step=last` means we came back from the review page: restore the saved answers.
  const [params] = useSearchParams();
  const resuming = params.get("step") !== null;
  const saved = resuming ? getState().templateEvents ?? [] : [];
  const [events, setEvents] = useState(() =>
    CONSOLE_EVENTS.map((e) => {
      const s = saved.find((x) => x.name === e.name);
      return s ? { name: e.name, picked: true, from: s.from, to: s.to } : { ...e, picked: false };
    }),
  );
  const [setups, setSetups] = useState(() => Object.fromEntries(saved.map((s) => [s.name, s.setup])));
  const [introOpen, setIntroOpen] = useState(!resuming);
  const [existsAlertOpen, setExistsAlertOpen] = useState(false);

  const picked = events.filter((e) => e.picked);
  // Steps: Events, then the five questions for each picked event, then Confirm setup.
  const steps = [{ q: "events" }, ...picked.flatMap((e, i) => EVENT_QUESTIONS.map((q) => ({ q, event: e.name, index: i }))), { q: "confirm" }];
  const [stepIndex, setStepIndex] = useState(() => (resuming && saved.length ? 1 + saved.length * EVENT_QUESTIONS.length : 0));
  const step = steps[Math.min(stepIndex, steps.length - 1)];
  const setup = step.event ? setups[step.event] ?? newEventSetup() : null;
  const update = (patch) => setSetups((prev) => ({ ...prev, [step.event]: { ...(prev[step.event] ?? newEventSetup()), ...patch } }));
  const updateSession = (i, patch) => update({ sessions: setup.sessions.map((s, j) => (j === i ? { ...s, ...patch } : s)) });

  const canContinue = (() => {
    switch (step.q) {
      case "events":
        return picked.length > 0 && picked.every((e) => e.from && e.to && e.to >= e.from);
      case "where":
        return setup.levels.length > 0 && (setup.scope === "all" || setup.some.length > 0);
      case "who":
        return setup.roles.length > 0;
      case "marking":
        return !setup.face || (setup.strict >= 1 && setup.strict <= 100);
      case "sessions":
        return sessionProblems(setup).length === 0;
      case "times":
        return timeProblems(setup).length === 0;
      default:
        return true;
    }
  })();

  const confirm = () => {
    const chosen = picked.map((e) => ({ name: e.name, from: e.from, to: e.to, setup: setups[e.name] }));
    // The review page still builds one register sheet: it uses every level picked and the most sessions in any event.
    const levels = levelOrder([...new Set(chosen.flatMap((c) => c.setup.levels))]);
    const frequency = chosen.some((c) => c.setup.sessions.length > 1) ? "Twice a day" : "Once a day";
    attendanceActions.setRegisterTemplateOptions({ levels, frequency, events: chosen });
    navigate("/attendance/register-summary");
  };

  const next = () => {
    if (step.q === "confirm") return confirm();
    if (step.q === "events") {
      // Every picked event needs its own answers; keep answers already given.
      setSetups((prev) => Object.fromEntries(picked.map((e) => [e.name, prev[e.name] ?? newEventSetup()])));
    }
    if (step.q === "where" && setup.levels.length === BOUNDARY_LEVELS.length && hasGeneratedRegisters()) return setExistsAlertOpen(true);
    if (step.q === "who") {
      // Sessions can only use roles taking part, so drop any that were unticked.
      update({ sessions: setup.sessions.map((s) => ({ ...s, roles: s.roles.filter((r) => setup.roles.includes(r)) })) });
    }
    setStepIndex((i) => i + 1);
  };

  const eventLabel = step.event && (
    <p className="mb-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
      <span className="rounded-xs bg-chip px-2 py-1 text-heading">{step.event}</span>
      <span>
        Event {step.index + 1} of {picked.length} · Question {EVENT_QUESTIONS.indexOf(step.q) + 1} of {EVENT_QUESTIONS.length}
      </span>
    </p>
  );

  return (
    <AppShell>
      <main className="min-w-0 flex-1 bg-muted/40 px-6 pb-28 pt-4">
        <div className="w-full">
          <Breadcrumb
            items={[
              { label: "Home", to: "/" },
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

          <div className="mt-5">
            <div className="rounded-lg border border-border bg-card px-8 py-6">
              {step.q === "events" && (
                <>
                  <h2 className="text-2xl font-bold text-heading">Which events does this campaign run?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Choose the events this campaign runs, then set the dates of each. Each event gets its own tab in the template.</p>
                  <div className="mt-5 overflow-hidden rounded-md border border-border">
                    <div className="grid grid-cols-[minmax(0,1fr)_180px_180px] gap-4 bg-muted px-4 py-2.5 text-xs font-bold text-foreground">
                      <span>Event</span>
                      <span>Start date</span>
                      <span>End date</span>
                    </div>
                    {events.map((e, i) => {
                      const set = (patch) => setEvents((prev) => prev.map((x, j) => (j === i ? { ...x, ...patch } : x)));
                      return (
                        <div key={e.name} className="grid grid-cols-[minmax(0,1fr)_180px_180px] items-center gap-4 border-t border-border px-4 py-3">
                          <button type="button" onClick={() => set({ picked: !e.picked })} className="flex items-center gap-3 text-left">
                            <Checkbox checked={e.picked} size="size-4.5" />
                            <span className="text-sm font-semibold text-foreground">{e.name}</span>
                          </button>
                          {e.picked ? (
                            <>
                              <input type="date" aria-label={`${e.name} start date`} value={e.from} onChange={(ev) => set({ from: ev.target.value })} className={inputClass} />
                              <input type="date" aria-label={`${e.name} end date`} value={e.to} min={e.from} onChange={(ev) => set({ to: ev.target.value })} className={inputClass} />
                            </>
                          ) : (
                            <span className="col-span-2 text-sm text-muted-foreground">Not used in this campaign</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {picked.length > 0 && (
                    <SystemLine>
                      {picked.length} of {events.length} events selected, so the template will have {plural(picked.length, "event tab")}.
                    </SystemLine>
                  )}
                </>
              )}

              {step.q === "where" && (
                <>
                  {eventLabel}
                  <h2 className="text-2xl font-bold text-heading">Where will attendance be taken?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Choose the levels where this event runs.</p>
                  <Field
                    label="Boundary level"
                    required
                    tip={
                      <InfoTooltip label="What is a boundary level?">
                        Boundary levels define how a location is divided and organised into different levels, arranged from the broadest to the most specific.
                      </InfoTooltip>
                    }
                  >
                    <MultiSelect
                      placeholder="Select boundary levels..."
                      options={BOUNDARY_LEVELS.map((l) => ({ value: l.label, meta: l.count }))}
                      selected={setup.levels}
                      onChange={(levels) => update({ levels, some: lowestLevel(levels) === lowestLevel(setup.levels) ? setup.some : [] })}
                    />
                  </Field>
                  {setup.levels.length > 0 && (
                    <Field label="Boundaries" required>
                      <ChoiceRow
                        value={setup.scope}
                        onChange={(scope) => update({ scope })}
                        options={[
                          { value: "all", label: "All boundaries" },
                          { value: "some", label: "Only some boundaries" },
                        ]}
                      />
                      {setup.scope === "some" && (
                        <div className="mt-3">
                          <MultiSelect
                            placeholder={`Select ${lowestLevel(setup.levels)} boundaries...`}
                            options={SAMPLE_AREAS[lowestLevel(setup.levels)].map((name) => ({ value: name }))}
                            selected={setup.some}
                            onChange={(some) => update({ some })}
                          />
                        </div>
                      )}
                    </Field>
                  )}
                  {setup.levels.length > 0 && (setup.scope === "all" || setup.some.length > 0) && (
                    <SystemLine>This event covers {boundaries(boundaryCount(setup))}.</SystemLine>
                  )}
                </>
              )}

              {step.q === "who" && (
                <>
                  {eventLabel}
                  <h2 className="text-2xl font-bold text-heading">Who takes part in this event?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Choose the roles in this event. Only roles from the microplan at the levels you picked are shown.</p>
                  <div className="mt-5 overflow-hidden rounded-md border border-border">
                    <div className="grid grid-cols-[minmax(0,1fr)_140px_100px_140px] gap-4 bg-muted px-4 py-2.5 text-xs font-bold text-foreground">
                      <span>Role</span>
                      <span>Kind</span>
                      <span>People</span>
                      <span>Level in microplan</span>
                    </div>
                    {offeredRoles(setup).map((r) => {
                      const on = setup.roles.includes(r.name);
                      return (
                        <button
                          key={r.name}
                          type="button"
                          onClick={() => update({ roles: on ? setup.roles.filter((x) => x !== r.name) : MICROPLAN_ROLES.map((x) => x.name).filter((x) => x === r.name || setup.roles.includes(x)) })}
                          className="grid w-full grid-cols-[minmax(0,1fr)_140px_100px_140px] items-center gap-4 border-t border-border px-4 py-3 text-left text-sm hover:bg-muted/60"
                        >
                          <span className="flex items-center gap-3 font-semibold text-foreground">
                            <Checkbox checked={on} size="size-4.5" />
                            {r.name}
                          </span>
                          <span className="text-foreground">{r.kind}</span>
                          <span className="text-foreground">{r.people}</span>
                          <span className="text-foreground">{r.level}</span>
                        </button>
                      );
                    })}
                  </div>
                  {(() => {
                    const hidden = MICROPLAN_ROLES.filter((r) => !setup.levels.includes(r.level));
                    return (
                      <SystemLine>
                        {setup.roles.length ? `${plural(registerCount(setup), "register")} will be created for this event.` : "Choose at least one role."}
                        {hidden.length > 0 && (
                          <span className="mt-1 block text-muted-foreground">
                            Not shown, because their level was not picked: {listText(hidden.map((r) => `${r.name} (${r.level})`))}.
                          </span>
                        )}
                      </SystemLine>
                    );
                  })()}
                </>
              )}

              {step.q === "marking" && (
                <>
                  {eventLabel}
                  <h2 className="text-2xl font-bold text-heading">How is attendance marked?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Set this once for the whole event. Every session of the event uses it.</p>
                  <Field label="Face check" required>
                    <ChoiceRow value={setup.face} onChange={(face) => update({ face })} options={[{ value: true, label: "Yes" }, { value: false, label: "No" }]} />
                  </Field>
                  {setup.face && (
                    <Field label="How strict (%)" required>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={setup.strict}
                        onChange={(e) => update({ strict: Number(e.target.value) })}
                        className={`${inputClass} max-w-[160px]`}
                        aria-label="How strict (%)"
                        aria-describedby="strict-hint"
                      />
                      <p id="strict-hint" className="mt-1.5 text-xs text-muted-foreground">
                        Below this match, the row is flagged for review.
                      </p>
                    </Field>
                  )}
                  <Field label="Signature" required>
                    <ChoiceRow value={setup.sign} onChange={(sign) => update({ sign })} options={[{ value: true, label: "Yes" }, { value: false, label: "No" }]} />
                  </Field>
                  <SystemLine>Marking for this event: {markingText(setup)}.</SystemLine>
                </>
              )}

              {step.q === "sessions" && (
                <>
                  {eventLabel}
                  <h2 className="text-2xl font-bold text-heading">What are the sessions of this event?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Add one or more sessions. Give each a name and choose the roles that attend it.</p>
                  <div className="mt-5 space-y-3">
                    {setup.sessions.map((s, i) => (
                      <div key={i} className="rounded-md border border-border p-4">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-bold text-heading">Session {i + 1}</h3>
                          {setup.sessions.length > 1 && (
                            <button
                              type="button"
                              onClick={() => update({ sessions: setup.sessions.filter((_, j) => j !== i) })}
                              className="flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                            >
                              <Trash2 className="size-4" aria-hidden="true" /> Remove
                            </button>
                          )}
                        </div>
                        <Field label="Session name" required>
                          <input aria-label={`Session ${i + 1} name`} value={s.name} placeholder="For example, Morning round" onChange={(e) => updateSession(i, { name: e.target.value })} className={inputClass} />
                        </Field>
                        <Field label="Roles attending" required>
                          <MultiSelect
                            placeholder="Select roles..."
                            options={setup.roles.map((r) => ({ value: r }))}
                            selected={s.roles}
                            onChange={(roles) => updateSession(i, { roles })}
                          />
                        </Field>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => update({ sessions: [...setup.sessions, newSession()] })}
                    className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                  >
                    <Plus className="size-4" aria-hidden="true" /> Add Session
                  </button>
                  <Problems items={sessionProblems(setup)} />
                </>
              )}

              {step.q === "times" && (
                <>
                  {eventLabel}
                  <h2 className="text-2xl font-bold text-heading">When does each session start and end?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Give each session the time workers check in and the time they check out.</p>
                  <div className="mt-5 overflow-hidden rounded-md border border-border">
                    <div className="grid grid-cols-[minmax(0,1fr)_180px_180px] gap-4 bg-muted px-4 py-2.5 text-xs font-bold text-foreground">
                      <span>Session</span>
                      <span>Check-in time</span>
                      <span>Check-out time</span>
                    </div>
                    {setup.sessions.map((s, i) => (
                      <div key={i} className="grid grid-cols-[minmax(0,1fr)_180px_180px] items-center gap-4 border-t border-border px-4 py-3">
                        <span className="text-sm font-semibold text-foreground">{s.name}</span>
                        <input type="time" aria-label={`${s.name} check-in time`} value={s.in} onChange={(e) => updateSession(i, { in: e.target.value })} className={inputClass} />
                        <input type="time" aria-label={`${s.name} check-out time`} value={s.out} onChange={(e) => updateSession(i, { out: e.target.value })} className={inputClass} />
                      </div>
                    ))}
                  </div>
                  <Problems items={setup.sessions.every((s) => s.in && s.out) ? timeProblems(setup) : []} />
                  {timeProblems(setup).length === 0 && <SystemLine>{plural(setup.sessions.length, "session")}, each with a check-in and a check-out time.</SystemLine>}
                </>
              )}

              {step.q === "confirm" && (
                <>
                  <h2 className="text-2xl font-bold text-heading">Confirm setup</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Every step is answered. Check the setup for each event, then confirm. You can change any answer until a billing period starts.</p>
                  <div className="mt-5 overflow-x-auto rounded-md border border-border">
                    <table className="w-full min-w-[900px] text-left text-sm">
                      <thead className="bg-muted text-xs font-bold text-foreground">
                        <tr>
                          {["Event", "Dates", "Where", "Who takes part", "Marking", "Sessions", "Registers"].map((h) => (
                            <th key={h} className="px-4 py-2.5 font-bold">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {picked.map((e) => {
                          const s = setups[e.name];
                          return (
                            <tr key={e.name} className="border-t border-border align-top">
                              <td className="px-4 py-3 font-semibold text-foreground">{e.name}</td>
                              <td className="px-4 py-3 text-foreground">{dateRange(e)}</td>
                              <td className="px-4 py-3 text-foreground">
                                {levelOrder(s.levels).join(", ")}
                                <span className="block text-xs text-muted-foreground">{s.scope === "all" ? "All boundaries" : `${boundaries(s.some.length)} at ${lowestLevel(s.levels)} only`}</span>
                              </td>
                              <td className="px-4 py-3 text-foreground">{s.roles.join(", ")}</td>
                              <td className="px-4 py-3 text-foreground">{markingText(s)}</td>
                              <td className="px-4 py-3 text-foreground">
                                {s.sessions.map((x) => (
                                  <span key={x.name} className="block">
                                    {x.name}: {x.in} to {x.out}
                                  </span>
                                ))}
                              </td>
                              <td className="px-4 py-3 text-foreground">{registerCount(s)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {(() => {
                    const unused = MICROPLAN_ROLES.filter((r) => !picked.some((e) => setups[e.name].roles.includes(r.name)));
                    return (
                      <SystemLine>
                        One template with {plural(picked.length, "event tab")}.
                        {unused.length > 0 && (
                          <span className="mt-1 block text-muted-foreground">
                            These roles take part in no event, so their {unused.reduce((n, r) => n + r.people, 0)} people will have no register:{" "}
                            {listText(unused.map((r) => r.name))}.
                          </span>
                        )}
                      </SystemLine>
                    );
                  })()}
                </>
              )}
            </div>
          </div>
        </div>
      </main>

      <FlowFooter>
        {stepIndex > 0 ? (
          <button onClick={() => setStepIndex((i) => Math.min(i, steps.length - 1) - 1)} className={backButtonClass}>
            Back
          </button>
        ) : (
          <Link to="/attendance" className={backButtonClass}>
            Back
          </Link>
        )}
        <button disabled={!canContinue} onClick={next} className={primaryButtonClass}>
          {step.q === "confirm" ? "Confirm Setup" : step.q === "times" && step.index === picked.length - 1 ? "Review Setup" : "Next"}
        </button>
      </FlowFooter>
      <BeforeYouBegin open={introOpen} onClose={() => setIntroOpen(false)} content={REGISTER_STEPS} />
      <Dialog open={existsAlertOpen} onOpenChange={setExistsAlertOpen}>
        <DialogContent className="max-w-[40rem] gap-0 bg-white px-10 pb-8 pt-10 text-center sm:rounded-lg">
          <svg viewBox="0 0 24 24" className="mx-auto size-14" aria-hidden="true">
            <path d="M12 2.5 22.5 21h-21L12 2.5Z" fill="#B91900" />
            <path d="M12 9v5.5" stroke="white" strokeWidth="2.2" strokeLinecap="square" />
            <path d="M12 17.2v1.4" stroke="white" strokeWidth="2.2" strokeLinecap="square" />
          </svg>
          <DialogTitle className="mt-4 text-2xl font-bold leading-tight text-heading">Registers already exist for these boundary levels</DialogTitle>
          <DialogDescription className="mt-3 text-base leading-relaxed text-foreground">
            Attendance registers have already been created for the{" "}
            <strong className="font-semibold">
              {BOUNDARY_LEVELS.slice(0, -1)
                .map((l) => l.label)
                .join(", ")}{" "}
              and {BOUNDARY_LEVELS[BOUNDARY_LEVELS.length - 1].label}
            </strong>{" "}
            boundary levels. To view or edit the existing register, go to <strong className="font-semibold">Manage Registers</strong>. You can also
            continue to create a new register; it will be generated with a <strong className="font-semibold">new Register ID</strong>.
          </DialogDescription>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button
              onClick={() => navigate("/attendance/registers")}
              className="rounded-md border border-primary bg-white px-4 py-3 text-base font-medium text-primary transition-colors hover:bg-primary/5"
            >
              Go to Manage Registers
            </button>
            <button
              onClick={() => {
                setExistsAlertOpen(false);
                setStepIndex((i) => i + 1);
              }}
              className="rounded-md bg-primary px-4 py-3 text-base font-medium text-primary-foreground transition-colors hover:brightness-95"
            >
              Continue Creating New Register
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
