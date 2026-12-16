import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { AppShell, Breadcrumb, FlowFooter } from "@/components/app-shell";
import { RadioCard, backButtonClass, primaryButtonClass } from "@/components/flow-controls";

/*
 * Preview only, not part of the flow: step 2 of "Customize your User Mapping Template" with the
 * enrollment date tied to each event's dates. ?case=one (registers from one event),
 * ?case=many (registers from two events), ?case=error (a date outside the event's dates).
 */

const PER_USER = "Different date for each user";
const SAME = "Same date for all users";

const EVENTS = {
  Distribution: { from: "2026-02-12", to: "2026-02-20" },
  Training: { from: "2026-02-05", to: "2026-02-07" },
};

const short = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const long = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const outside = (name, iso) => !!iso && (iso < EVENTS[name].from || iso > EVENTS[name].to);

function DateField({ id, label, value, onChange, hint, error }) {
  return (
    <div className="mt-6 border-t border-border pt-6">
      <div className="grid grid-cols-1 items-start gap-x-6 gap-y-2 md:grid-cols-[minmax(180px,2fr)_3fr]">
        <label htmlFor={id} className="text-sm font-bold text-foreground">
          {label} <span className="text-[#B91900]">*</span>
        </label>
        <div>
          <input
            id={id}
            type="date"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-invalid={!!error || undefined}
            aria-describedby={`${id}-hint`}
            className={`w-full rounded-lg border bg-card px-3 py-2.5 text-sm text-foreground ${error ? "border-[#B91900]" : "border-input"}`}
          />
          {error ? (
            <p id={`${id}-hint`} className="mt-1 text-xs font-semibold text-[#B91900]">
              {error}
            </p>
          ) : (
            <p id={`${id}-hint`} className="mt-1 text-xs text-muted-foreground">
              {hint}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MapDatePreview() {
  const [params] = useSearchParams();
  const kind = params.get("case") ?? "one";
  const names = kind === "many" ? ["Distribution", "Training"] : ["Distribution"];
  const [enrollment, setEnrollment] = useState(SAME);
  const [dates, setDates] = useState(() =>
    Object.fromEntries(names.map((n) => [n, kind === "error" ? "2026-02-25" : EVENTS[n].from])),
  );
  const setDate = (name) => (iso) => setDates((d) => ({ ...d, [name]: iso }));
  const errorFor = (name) => (outside(name, dates[name]) ? `Choose a date between ${short(EVENTS[name].from)} and ${long(EVENTS[name].to)}, when ${name} runs.` : "");
  const hasError = enrollment === SAME && names.some((n) => errorFor(n) || !dates[n]);

  const options = [
    {
      label: PER_USER,
      text: (
        <>
          Set an enrollment date for every user on each tab of the generated template: <strong className="font-semibold">Frontline Workers</strong>,{" "}
          <strong className="font-semibold">Attendance Markers</strong> and <strong className="font-semibold">Attendance Approvers</strong>.
        </>
      ),
    },
    {
      label: SAME,
      text: names.length > 1 ? "Choose one enrollment date for each event. It applies to everyone on that event's registers." : "Choose one enrollment date that applies to everyone.",
    },
  ];

  return (
    <AppShell>
      <main className="min-w-0 flex-1 bg-muted/40 px-6 pb-28 pt-4">
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Attendance Setup & Management", to: "/attendance" }, { label: "Customize your User Mapping Template" }]} />
        <h1 className="mt-3 font-condensed text-3xl font-bold text-heading">Customize your User Mapping Template</h1>
        <p className="mt-1 text-sm text-muted-foreground">Set up the template by choosing which registers it covers and from when attendance is marked.</p>

        <div className="mt-5 rounded-lg border border-border bg-card px-8 py-6">
          <h2 className="text-2xl font-bold text-heading">From which date should attendance be marked for these users?</h2>
          <p className="mt-1 text-sm text-muted-foreground">This is the enrollment date. Users appear on the register from this date and can be marked Present or Absent.</p>
          <div className="mt-4 space-y-3">
            {options.map((o) => (
              <RadioCard key={o.label} label={o.label} text={o.text} selected={enrollment === o.label} onSelect={() => setEnrollment(o.label)} />
            ))}
          </div>
          {enrollment === SAME &&
            names.map((name) =>
              names.length > 1 ? (
                <DateField
                  key={name}
                  id={`date-${name}`}
                  label={name}
                  value={dates[name]}
                  onChange={setDate(name)}
                  hint={`Runs ${short(EVENTS[name].from)} to ${long(EVENTS[name].to)}. The start date is selected by default. You can change it if needed.`}
                  error={errorFor(name)}
                />
              ) : (
                <DateField
                  key={name}
                  id={`date-${name}`}
                  label="Enrollment Date"
                  value={dates[name]}
                  onChange={setDate(name)}
                  hint={`The ${name} start date is selected by default. You can change it if needed.`}
                  error={errorFor(name)}
                />
              ),
            )}
        </div>
      </main>
      <FlowFooter>
        <button type="button" className={backButtonClass}>
          <ChevronLeft className="size-4" /> Back
        </button>
        <button type="button" disabled={hasError} className={primaryButtonClass}>
          Review Template
        </button>
      </FlowFooter>
    </AppShell>
  );
}
