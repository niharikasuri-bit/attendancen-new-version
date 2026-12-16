import { Fragment, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { AppShell, Breadcrumb, FlowFooter } from "@/components/app-shell";
import { Checkbox, RadioDot, backButtonClass, primaryButtonClass } from "@/components/flow-controls";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { attendanceActions, getState } from "@/lib/attendance-store";
import { InfoTooltip } from "@/components/info-tooltip";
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
  { name: "Distributor", people: 188, level: "Settlement" },
  { name: "Social mobiliser", people: 46, level: "Settlement" },
  { name: "Recorder", people: 24, level: "Settlement" },
  { name: "Field support", people: 24, level: "Settlement" },
  { name: "Warehouse staff", people: 6, level: "Settlement" },
  { name: "Team supervisor", people: 18, level: "Ward" },
  { name: "Ward supervisor", people: 6, level: "LGA" },
  { name: "LGA supervisor", people: 1, level: "LGA" },
  { name: "State officer", people: 1, level: "State" },
];

/** One screen per step; every screen covers all events at once. */
const STEPS = [
  { id: "events", label: "Events" },
  { id: "where", label: "Boundaries" },
  { id: "who", label: "Roles" },
  { id: "marking", label: "Marking" },
  { id: "sessions", label: "Times a Day" },
];

const MAX_SESSIONS = 6;
const newWhere = () => ({ levels: [], scope: "all", some: [] });
const newEventSetup = () => ({ ...newWhere(), roles: [], face: true, sign: true, sessionCount: 1, record: true });

const levelOrder = (labels) => BOUNDARY_LEVELS.map((l) => l.label).filter((l) => labels.includes(l));
const lowestLevel = (levels) => levelOrder(levels).at(-1);


const whereDone = (w) => w.levels.length > 0 && (w.scope === "all" || w.some.length > 0);

/** Boundaries an event covers at one level: every one, or only those picked at the lowest level. */
const boundariesAt = (w, level) => (w.scope === "some" && level === lowestLevel(w.levels) ? w.some.length : SAMPLE_AREAS[level].length);
const offeredRoles = (w) => MICROPLAN_ROLES.filter((r) => w.levels.includes(r.level));


/**
 * Numbered circles joined by lines, edge to edge with the question box (colours and sizes from the DS Stepper):
 * done = orange circle with a tick, current = orange circle with its number, upcoming = white circle with a grey ring.
 * Lines touch the circles: 4px orange up to the current step, 2px grey after it.
 */
const lineClass = (k, current) => (k <= current ? "h-1 bg-[#C84C0E]" : "h-0.5 bg-[#D6D5D4]");
function Stepper({ current }) {
  const last = STEPS.length - 1;
  return (
    <nav aria-label="Progress" className="mt-5">
      <ol className="grid w-full items-start" style={{ gridTemplateColumns: STEPS.map((_, i) => (i ? "minmax(24px,1fr) auto" : "auto")).join(" ") }}>
        {STEPS.map((s, i) => {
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
                <span
                  className={`relative flex size-8 items-center justify-center rounded-full text-sm font-semibold ${
                    done || on ? "bg-[#C84C0E] text-white" : "border-2 border-[#D6D5D4] bg-white text-[#707070]"
                  }`}
                >
                  {done ? <Check className="size-4" strokeWidth={3} aria-hidden="true" /> : i + 1}
                  {done && <span className="sr-only">Done: </span>}
                </span>
                <span className={`mt-2 whitespace-nowrap text-sm ${on ? "font-bold text-[#0B0C0C]" : done ? "text-[#0B0C0C]" : "text-[#505A5F]"}`}>{s.label}</span>
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}

/** Dropdown with a checkbox for each option and an optional Select All row. */
function MultiSelect({ label, placeholder, options, selected, onChange, selectAll = true }) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const ref = useRef(null);
  const toggleOpen = () => {
    // Open upward when the space below is covered by the footer bar.
    if (!open && ref.current) setUp(window.innerHeight - ref.current.getBoundingClientRect().bottom < 320);
    setOpen((o) => !o);
  };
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
  const all = selected.length === options.length && options.length > 0;
  const toggle = (v) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : options.map((o) => o.value).filter((x) => x === v || selected.includes(x)));
  return (
    <div ref={ref} className="relative min-w-0 flex-1">
      <button
        type="button"
        aria-label={label}
        onClick={toggleOpen}
        aria-expanded={open}
        className={`flex w-full items-center justify-between gap-2 rounded-md border bg-card px-3 py-2.5 text-left text-sm ${open ? "border-primary" : "border-input"}`}
      >
        <span className={`truncate ${selected.length ? "text-foreground" : "text-muted-foreground"}`}>
          {selected.length ? (selected.length > 3 ? `${selected.length} selected` : selected.join(", ")) : placeholder}
        </span>
        {open ? <ChevronUp className="size-4 shrink-0 text-muted-foreground" /> : <ChevronDown className="size-4 shrink-0 text-muted-foreground" />}
      </button>
      {open && (
        <div className={`absolute z-40 w-full min-w-[240px] ${up ? "bottom-full mb-1" : "mt-1"}`}>
          <div className="max-h-72 overflow-auto rounded-md border border-border bg-card shadow-lg">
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
            <button key={o.value} type="button" onClick={() => toggle(o.value)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-muted">
              <Checkbox checked={selected.includes(o.value)} size="size-4.5" />
              <span className="text-sm font-semibold text-foreground">{o.value}</span>
              {o.meta && <span className="ml-auto shrink-0 text-xs text-muted-foreground">{o.meta}</span>}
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
          {label} {required && <span className="text-primary">*</span>}
        </span>
        {tip}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function ChoiceRow({ options, value, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold ${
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
const YES_NO = [
  { value: true, label: "Yes" },
  { value: false, label: "No" },
];



/** A table with one row per event, as on the Events question. */
function EventTable({ columns, template, children }) {
  return (
    <div className="mt-5 rounded-md border border-border">
      <div className="grid gap-4 rounded-t-md bg-muted px-4 py-2.5 text-xs font-bold text-foreground" style={{ gridTemplateColumns: template }}>
        {columns.map((c) => (
          <span key={c}>{c}</span>
        ))}
      </div>
      {children}
    </div>
  );
}
function EventRow({ template, children }) {
  return (
    <div className="grid items-start gap-4 border-t border-border px-4 py-3" style={{ gridTemplateColumns: template }}>
      {children}
    </div>
  );
}

/** Boundary level + all/some boundaries, used once (same for all) or in each event row. */
function WhereFields({ where, onChange, compact, name }) {
  const lowest = lowestLevel(where.levels);
  const levels = (
    <MultiSelect
      label={name ? `Boundary levels for ${name}` : "Boundary levels"}
      placeholder="Select boundary levels..."
      options={BOUNDARY_LEVELS.map((l) => ({ value: l.label, meta: l.count }))}
      selected={where.levels}
      onChange={(lv) => onChange({ levels: lv, some: lowestLevel(lv) === lowest ? where.some : [] })}
    />
  );
  const scope = where.levels.length > 0 && (
    <>
      <ChoiceRow
        label={name ? `Boundaries for ${name}` : "Boundaries"}
        value={where.scope}
        onChange={(sc) => onChange({ scope: sc })}
        options={[
          { value: "all", label: "All boundaries" },
          { value: "some", label: "Only some" },
        ]}
      />
      {where.scope === "some" && (
        <div className="mt-2">
          <MultiSelect
            label={`${lowest} boundaries${name ? ` for ${name}` : ""}`}
            placeholder={`Select ${lowest} boundaries...`}
            options={SAMPLE_AREAS[lowest].map((n) => ({ value: n }))}
            selected={where.some}
            onChange={(some) => onChange({ some })}
          />
        </div>
      )}
    </>
  );
  if (compact) {
    return (
      <>
        <div className="min-w-0">{levels}</div>
        <div className="min-w-0">{scope || <span className="block pt-2.5 text-sm text-muted-foreground">Pick levels first</span>}</div>
      </>
    );
  }
  return (
    <>
      <Field
        label="Boundary level"
        required
        tip={
          <InfoTooltip label="What is a boundary level?">
            Boundary levels define how a location is divided and organised into different levels, arranged from the broadest to the most specific.
          </InfoTooltip>
        }
      >
        {levels}
      </Field>
      {scope && (
        <Field label="Boundaries" required>
          {scope}
        </Field>
      )}
    </>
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
  const [mode, setMode] = useState(() => saved[0]?.setup.mode ?? "same");
  const [shared, setShared] = useState(() => (saved[0]?.setup.mode === "same" ? { levels: saved[0].setup.levels, scope: saved[0].setup.scope, some: saved[0].setup.some } : newWhere()));
  const [stepIndex, setStepIndex] = useState(() => (resuming && saved.length ? STEPS.length - 1 : 0));
  const [existsAlertOpen, setExistsAlertOpen] = useState(false);

  const step = STEPS[stepIndex].id;
  const picked = events.filter((e) => e.picked);
  const sameWhere = mode === "same" || picked.length < 2;
  const setupOf = (name) => {
    const s = setups[name] ?? newEventSetup();
    return sameWhere ? { ...s, ...shared } : s;
  };
  const update = (name, patch) => setSetups((prev) => ({ ...prev, [name]: { ...(prev[name] ?? newEventSetup()), ...patch } }));

  const canContinue = (() => {
    switch (step) {
      case "events":
        return picked.length > 0 && picked.every((e) => e.from && e.to && e.to >= e.from);
      case "where":
        return sameWhere ? whereDone(shared) : picked.every((e) => whereDone(setupOf(e.name)));
      case "who":
        return picked.every((e) => setupOf(e.name).roles.length > 0);
      case "sessions":
        return picked.every((e) => {
          const n = setupOf(e.name).sessionCount;
          return Number.isInteger(n) && n >= 1 && n <= MAX_SESSIONS;
        });
      default:
        return true;
    }
  })();

  const confirm = () => {
    const chosen = picked.map((e) => {
      const s = setupOf(e.name);
      const roleLevels = [...new Set(MICROPLAN_ROLES.filter((r) => s.roles.includes(r.name)).map((r) => r.level))];
      const sessions = Array.from({ length: s.sessionCount }, (_, i) => ({ name: `Session ${i + 1}` }));
      return { name: e.name, from: e.from, to: e.to, setup: { ...s, mode: sameWhere ? "same" : "different", roleLevels, sessions } };
    });
    // The upload summary uses every level picked and whether any event has more than one session.
    const levels = levelOrder([...new Set(chosen.flatMap((c) => c.setup.levels))]);
    const frequency = chosen.some((c) => c.setup.sessionCount > 1) ? "Twice a day" : "Once a day";
    attendanceActions.setRegisterTemplateOptions({ levels, frequency, events: chosen });
    navigate("/attendance/register-summary");
  };

  const next = () => {
    if (step === "sessions") return confirm();
    if (step === "where") {
      if (sameWhere && shared.levels.length === BOUNDARY_LEVELS.length && hasGeneratedRegisters()) return setExistsAlertOpen(true);
      // Roles can only come from the levels picked, so drop any that no longer fit.
      setSetups((prev) =>
        Object.fromEntries(
          picked.map((e) => {
            const s = { ...(prev[e.name] ?? newEventSetup()) };
            const levels = sameWhere ? shared.levels : s.levels;
            return [e.name, { ...s, roles: s.roles.filter((r) => levels.includes(MICROPLAN_ROLES.find((x) => x.name === r).level)) }];
          }),
        ),
      );
    }
    setStepIndex((i) => i + 1);
  };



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

          <Stepper current={stepIndex} />

          <div className="mt-5">
            <div className="rounded-lg border border-border bg-card px-8 py-6">
              {step === "events" && (
                <>
                  <h2 className="text-2xl font-bold text-heading">Which events should the attendance template include?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Select the events and enter the dates each one runs.</p>
                  <EventTable columns={["Event", "Start date", "End date"]} template="minmax(0,1fr) 180px 180px">
                    {events.map((e, i) => {
                      const set = (patch) => setEvents((prev) => prev.map((x, j) => (j === i ? { ...x, ...patch } : x)));
                      return (
                        <EventRow key={e.name} template="minmax(0,1fr) 180px 180px">
                          <button type="button" onClick={() => set({ picked: !e.picked })} className="flex items-center gap-3 self-center text-left">
                            <Checkbox checked={e.picked} size="size-4.5" />
                            <span className="text-sm font-semibold text-foreground">{e.name}</span>
                          </button>
                          {e.picked ? (
                            <>
                              <input type="date" aria-label={`${e.name} start date`} value={e.from} onChange={(ev) => set({ from: ev.target.value })} className={inputClass} />
                              <input type="date" aria-label={`${e.name} end date`} value={e.to} min={e.from} onChange={(ev) => set({ to: ev.target.value })} className={inputClass} />
                            </>
                          ) : (
                            <span className="col-span-2 self-center">
                              <span className="inline-block rounded-xs bg-muted px-2 py-1 text-xs font-semibold text-foreground">Not used in this campaign</span>
                            </span>
                          )}
                        </EventRow>
                      );
                    })}
                  </EventTable>
                </>
              )}

              {step === "where" && (
                <>
                  <h2 className="text-2xl font-bold text-heading">Where will attendance be taken?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Choose the levels where a supervisor marks attendance for their workers.</p>
                  {picked.length > 1 && (
                    <Field label="Same boundaries for all events?" required>
                      <ChoiceRow
                        label="Same boundaries for all events?"
                        value={mode}
                        onChange={setMode}
                        options={[
                          { value: "same", label: "Yes, same for all events" },
                          { value: "different", label: "No, different for each event" },
                        ]}
                      />
                    </Field>
                  )}
                  {sameWhere ? (
                    <WhereFields where={shared} onChange={(patch) => setShared((w) => ({ ...w, ...patch }))} />
                  ) : (
                    <EventTable columns={["Event", "Boundary level", "Boundaries"]} template="200px minmax(0,1fr) minmax(0,1fr)">
                      {picked.map((e) => {
                        const s = setupOf(e.name);
                        return (
                          <EventRow key={e.name} template="200px minmax(0,1fr) minmax(0,1fr)">
                            <span className="pt-2.5 text-sm font-semibold text-foreground">{e.name}</span>
                            <WhereFields compact name={e.name} where={s} onChange={(patch) => update(e.name, patch)} />
                          </EventRow>
                        );
                      })}
                    </EventTable>
                  )}
                </>
              )}

              {step === "who" && (
                <>
                  <h2 className="text-2xl font-bold text-heading">Which roles should the attendance template include for each event?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Select the roles whose attendance is taken in each event.</p>
                  <EventTable columns={["Event", "Roles taking part"]} template="200px minmax(0,1fr)">
                    {picked.map((e) => {
                      const s = setupOf(e.name);
                      return (
                        <EventRow key={e.name} template="200px minmax(0,1fr)">
                          <span className="pt-2.5 text-sm font-semibold text-foreground">{e.name}</span>
                          <MultiSelect
                            label={`Roles taking part in ${e.name}`}
                            placeholder="Select roles..."
                            options={offeredRoles(s).map((r) => ({ value: r.name, meta: `${r.people} people · ${r.level}` }))}
                            selected={s.roles}
                            onChange={(roles) => update(e.name, { roles })}
                          />
                        </EventRow>
                      );
                    })}
                  </EventTable>
                </>
              )}

              {step === "marking" && (
                <>
                  <h2 className="text-2xl font-bold text-heading">How will attendance be marked for the events?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Choose face check, signature, or both for each event.</p>
                  <EventTable columns={["Event", "Face check", "Signature"]} template="200px minmax(0,1fr) minmax(0,1fr)">
                    {picked.map((e) => {
                      const s = setupOf(e.name);
                      return (
                        <EventRow key={e.name} template="200px minmax(0,1fr) minmax(0,1fr)">
                          <span className="pt-2 text-sm font-semibold text-foreground">{e.name}</span>
                          <ChoiceRow label={`Face check for ${e.name}`} value={s.face} onChange={(face) => update(e.name, { face })} options={YES_NO} />
                          <ChoiceRow label={`Signature for ${e.name}`} value={s.sign} onChange={(sign) => update(e.name, { sign })} options={YES_NO} />
                        </EventRow>
                      );
                    })}
                  </EventTable>
                </>
              )}

              {step === "sessions" && (
                <>
                  <h2 className="text-2xl font-bold text-heading">How many times a day is attendance taken in each event?</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Enter how many times a day workers are marked present or absent, and choose whether to record the time they check in and check out.</p>
                  <EventTable columns={["Event", "Times a day", "Record check-in and check-out times?"]} template="200px 200px minmax(0,1fr)">
                    {picked.map((e) => {
                      const s = setupOf(e.name);
                      return (
                        <EventRow key={e.name} template="200px 200px minmax(0,1fr)">
                          <span className="pt-2.5 text-sm font-semibold text-foreground">{e.name}</span>
                          <input
                            type="number"
                            min={1}
                            max={MAX_SESSIONS}
                            aria-label={`Times a day for ${e.name}`}
                            value={Number.isNaN(s.sessionCount) ? "" : s.sessionCount}
                            onChange={(ev) => update(e.name, { sessionCount: ev.target.value === "" ? NaN : Number(ev.target.value) })}
                            className={inputClass}
                          />
                          <ChoiceRow label={`Record check-in and check-out times for ${e.name}`} value={s.record} onChange={(record) => update(e.name, { record })} options={YES_NO} />
                        </EventRow>
                      );
                    })}
                  </EventTable>
                  {!canContinue && <p className="mt-4 text-sm text-destructive">Enter a number from 1 to {MAX_SESSIONS} for every event.</p>}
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
          {step === "sessions" ? "Review Template" : "Next"}
        </button>
      </FlowFooter>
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
