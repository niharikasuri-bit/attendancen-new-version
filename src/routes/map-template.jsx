import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Loader, useOverlayLoader, usePageLoading } from "@/components/loader";
import { ChevronLeft, Info, Search, X } from "lucide-react";
import { AppShell, Breadcrumb, FlowFooter } from "@/components/app-shell";
import { Checkbox, backButtonClass, primaryButtonClass } from "@/components/flow-controls";
import { attendanceActions, getRegisters, getState, useAttendanceStore } from "@/lib/attendance-store";
import { AlertCard } from "@egovernments/digit-ui-components";
import { DigitSelect, EventRow, EventTable, MultiSelect, SameCheckbox, Stepper, req } from "./customize-template";

// Steps: 0 registers, 1 dates (enrollment set here, de-enrollment explained), 2 team code.
// De-enrollment date and team code are not set here: they are explained, then filled in the template.
const MAP_STEPS = [
  { id: "registers", label: "Registers" },
  { id: "dates", label: "Dates" },
  { id: "team", label: "Team Code" },
];
const LAST_STEP = MAP_STEPS.length - 1;

const PER_EVENT = "Different date for each event";
// For each event: everyone starts on one date, or each user's date is entered in the template.
const SAME_FOR_USERS = "Same date for all users";
const PER_USER = "Different date for each user";
const DATE_TABLE = "minmax(180px,1fr) minmax(240px,1fr) minmax(200px,1fr) minmax(200px,1fr)";

const shortDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const longDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const range = (from, to) => `${shortDate(from)} to ${longDate(to)}`;

/** Events of the selected registers, with their dates, in first-seen order. */
const eventsOf = (registers) => {
  const seen = new Map();
  registers.forEach((r) => r.event && r.eventFrom && r.eventTo && !seen.has(r.event) && seen.set(r.event, { name: r.event, from: r.eventFrom, to: r.eventTo }));
  return [...seen.values()];
};

const plural = (n, word) => `${n} ${n === 1 ? word : `${word}s`}`;

function DateField({ id, label, value, onChange, hint, error }) {
  return (
    <div className="mt-6">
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
            className={`w-full rounded-lg border bg-card px-3 py-2.5 text-sm text-foreground ${error ? "border-[#B91900]" : "border-[#505A5F]"}`}
          />
          <p id={`${id}-hint`} className={`mt-1 text-xs ${error ? "font-semibold text-[#B91900]" : "text-muted-foreground"}`}>
            {error || hint}
          </p>
        </div>
      </div>
    </div>
  );
}

function SearchField({ id, label, value, onChange, placeholder }) {
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-foreground">
        {label}
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
        <input
          id={id}
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-md border border-[#505A5F] bg-card py-2.5 pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
        />
      </div>
    </div>
  );
}

/** Register checklist with name search and Event / Boundary Level filters. Selections are kept while searching. */
function RegisterPicker({ registers, selected, onChange, newIds }) {
  const [nameQuery, setNameQuery] = useState("");
  const [eventFilter, setEventFilter] = useState([]);
  const [levelFilter, setLevelFilter] = useState([]);
  const eventOptions = [...new Set(registers.map((r) => r.event).filter(Boolean))].map((value) => ({ value }));
  const levelOptions = [...new Set(registers.map((r) => r.boundary).filter(Boolean))].map((value) => ({ value }));
  const name = nameQuery.trim().toLowerCase();
  const searching = !!(name || eventFilter.length || levelFilter.length);
  const shown = registers.filter(
    (r) =>
      (!name || r.name.toLowerCase().includes(name)) &&
      (!eventFilter.length || eventFilter.includes(r.event)) &&
      (!levelFilter.length || levelFilter.includes(r.boundary)),
  );
  const shownSelected = shown.filter((r) => selected.includes(r.id)).length;
  const allShown = shown.length > 0 && shownSelected === shown.length;

  const toggle = (id) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const toggleShown = () => {
    const ids = new Set(shown.map((r) => r.id));
    onChange(allShown ? selected.filter((id) => !ids.has(id)) : [...new Set([...selected, ...ids])]);
  };

  return (
    <div className="mt-4 rounded-lg border border-border">
      <div className="flex flex-col gap-3 rounded-t-lg border-b border-border bg-info-bg p-3 sm:flex-row sm:items-end">
        <SearchField id="register-name-search" label="Register name" value={nameQuery} onChange={setNameQuery} placeholder="e.g. BILL 16273673" />
        <div className="min-w-0 flex-1">
          <span className="mb-1 block text-xs font-medium text-foreground">Event</span>
          <MultiSelect label="Event" placeholder="All events" options={eventOptions} selected={eventFilter} onChange={setEventFilter} />
        </div>
        <div className="min-w-0 flex-1">
          <span className="mb-1 block text-xs font-medium text-foreground">Boundary Level</span>
          <MultiSelect label="Boundary Level" placeholder="All boundary levels" options={levelOptions} selected={levelFilter} onChange={setLevelFilter} />
        </div>
        {searching && (
          <button
            type="button"
            onClick={() => {
              setNameQuery("");
              setEventFilter([]);
              setLevelFilter([]);
            }}
            className="shrink-0 pb-2 text-sm font-medium text-primary hover:underline"
          >
            Clear search
          </button>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
        <button
          type="button"
          role="checkbox"
          aria-checked={allShown ? "true" : shownSelected > 0 ? "mixed" : "false"}
          disabled={shown.length === 0}
          onClick={toggleShown}
          className="flex items-center gap-3 text-sm font-semibold text-primary disabled:opacity-40"
        >
          <Checkbox checked={allShown} indeterminate={shownSelected > 0 && !allShown} />
          {searching ? `Select all ${plural(shown.length, "result")}` : "Select all"}
        </button>
        <span className="flex items-center gap-3 text-sm text-muted-foreground" aria-live="polite">
          {plural(selected.length, "register")} selected
          {selected.length > 0 && (
            <button type="button" onClick={() => onChange([])} className="font-medium text-primary hover:underline">
              Clear
            </button>
          )}
        </span>
      </div>

      <ul className="max-h-[420px] overflow-y-auto rounded-b-lg" aria-label="Registers">
        {shown.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted-foreground">No registers match your search.</li>}
        {shown.map((r) => {
          const checked = selected.includes(r.id);
          return (
            <li key={r.id} className="border-b border-border last:border-0">
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => toggle(r.id)}
                className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors ${checked ? "bg-selected-bg" : "hover:bg-muted/40"}`}
              >
                <span className="mt-0.5">
                  <Checkbox checked={checked} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-heading">{r.name}</span>
                    {newIds.includes(r.id) && (
                      <span className="rounded-xs bg-green-100 px-1.5 py-0.5 text-[11px] font-semibold text-green-800">New</span>
                    )}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                    {[r.event, r.boundary, `${r.frequency} a day`].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{plural(r.users, "user")}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function MapTemplate() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const store = useAttendanceStore();
  const registers = useMemo(() => getRegisters(store), [store]);

  // `?step=N` means we came back from the review page: restore the saved choices.
  const stepParam = params.get("step");
  // Opened from View Register for one register: only the Dates step, then the template is generated.
  const single = params.get("register");
  const withLoader = useOverlayLoader();
  const resuming = stepParam !== null;
  const saved = resuming ? getState().mappingOptions : null;

  // Otherwise preselect the registers just uploaded, or the one we came from on View Register.
  const [newIds] = useState(() => {
    if (params.get("preselect") !== "latest") return [];
    const ids = getRegisters(getState()).map((r) => r.id);
    return getState().latestIds.filter((id) => ids.includes(id));
  });
  // Users picked on View Register only apply when the flow was opened from there (?step=1).
  useEffect(() => {
    if (!resuming) attendanceActions.setMappingUsers([]);
  }, [resuming]);
  const [selected, setSelected] = useState(() => {
    if (resuming) return getState().mappingIds;
    // `?register=` (from View Register) or `?registers=a,b` (bulk action on Manage Registers).
    const ids = (params.get("registers") ?? params.get("register") ?? "").split(",").filter(Boolean);
    return ids.length ? ids : newIds;
  });

  // Every register on Manage Registers is listed, except the few that already have enrollment
  // dates set — unless the user explicitly came here to map one (e.g. from View Register).
  // First-time users (who haven't mapped anyone yet) see every register and no notice.
  const firstTimeMapping = store.users.length === 0;
  const selectable = firstTimeMapping ? registers : registers.filter((r) => !r.enrollmentSet || selected.includes(r.id));
  const hiddenCount = registers.length - selectable.length;
  const [noticeOpen, setNoticeOpen] = useState(true);

  const loading = usePageLoading();
  const [step, setStep] = useState(() => (single ? 1 : Math.min(Math.max(Number(stepParam) || 0, 0), LAST_STEP)));
  const singleRegister = single ? registers.find((r) => r.id === single) : null;
  // Older saved choices used "Set per user" for the per-user option.
  // Enrollment dates follow the events of the selected registers. Users who start later get their own date in the file.
  const events = useMemo(() => eventsOf(registers.filter((r) => selected.includes(r.id))), [registers, selected]);
  const [enrollmentDate, setEnrollmentDate] = useState(saved?.enrollmentDate ?? "");
  const [eventDates, setEventDates] = useState(saved?.eventDates ?? {});
  const [eventModes, setEventModes] = useState(saved?.eventModes ?? {});
  // "Same for all events" is ticked by default, like the checkboxes in the template setup.
  const [datesMode, setDatesMode] = useState(saved?.datesMode ?? "same");
  const [teamInfoOpen, setTeamInfoOpen] = useState(true);
  const modeOf = (e) => eventModes[e.name] || SAME_FOR_USERS;
  const oneDate = enrollmentDate || "2026-02-12";
  const dateOf = (e) => eventDates[e.name] || e.from;
  // Each event has its own enrollment date; registers without an event share one date.
  const useOne = !events.length;
  // Ticked: one row for all events, running from the first event's start to the last event's end.
  const sameDates = events.length > 1 && datesMode === "same";
  // The shared date must fall on a day when every selected event is running: from the latest start to the earliest end.
  const allEvents = events.length ? { name: "All events", all: true, from: events.map((e) => e.from).sort().at(-1), to: events.map((e) => e.to).sort()[0] } : null;
  const noCommonDay = !!allEvents && allEvents.from > allEvents.to;
  const dateRows = sameDates ? [allEvents] : events;
  const modeFor = (e) => (sameDates ? modeOf(allEvents) : modeOf(e));
  const dateFor = (e) => (sameDates ? dateOf(allEvents) : dateOf(e));
  const eventError = (e) => {
    if (modeOf(e) === PER_USER) return "";
    if (e.all && noCommonDay) return "These events never run on the same day. Untick the box to choose a date for each event.";
    if (dateOf(e) >= e.from && dateOf(e) <= e.to) return "";
    return e.all ? `Choose a date between ${shortDate(e.from)} and ${longDate(e.to)}, when every event is running.` : `Choose a date between ${shortDate(e.from)} and ${longDate(e.to)}, when ${e.name} runs.`;
  };
  const errorId = (e) => `date-error-${e.name.replace(/\W+/g, "-")}`;
  const datesValid = useOne ? !!oneDate : dateRows.every((e) => !eventError(e));
  const canContinue = step === 0 ? selected.length > 0 : step === 1 ? datesValid : true;

  const next = () => {
    if (step === 0 || single) attendanceActions.setMappingRegisters(selected);
    if (!single && step < LAST_STEP) return setStep((s) => s + 1);
    attendanceActions.setMappingOptions({
      enrollment: PER_EVENT,
      enrollmentDate: oneDate,
      datesMode,
      eventDates: Object.fromEntries(events.filter((e) => modeFor(e) === SAME_FOR_USERS).map((e) => [e.name, dateFor(e)])),
      eventModes: Object.fromEntries(events.map((e) => [e.name, modeFor(e)])),
    });
    if (single) return void withLoader("Generating your user mapping template…", null, 1800).then(() => navigate(`/attendance/upload-mapping?register=${single}`));
    navigate("/attendance/map-summary");
  };

  return (
    <AppShell>
      <main className="min-w-0 flex-1 bg-muted/40 px-6 pb-28 pt-4">
        <div className="w-full">
          <Breadcrumb
            items={[
              { label: "Home", to: "/campaign" },
              { label: "Attendance Setup & Management", to: "/attendance" },
              ...(single ? [{ label: "View Register", to: `/attendance/registers/${single}?from=manage` }] : []),
              { label: "Customize your User Mapping Template" },
            ]}
          />
          <div className="mt-3">
            <div className="min-w-0">
              <h1 className="font-condensed text-3xl font-bold text-heading">Customize your User Mapping Template</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {single
                  ? `Set from when attendance is marked for the users of ${[singleRegister?.name, singleRegister?.boundaryName].filter(Boolean).join(", ") || "this register"}.`
                  : "Set up the template by choosing which registers it covers and from when attendance is marked."}
              </p>
            </div>
          </div>

          {!single && <Stepper steps={MAP_STEPS} current={step} onSelect={setStep} />}

          <div className="mt-5">
            <div className="rounded-lg border border-border bg-card px-8 py-6">
            {step === 0 && (
              <>
                <h2 className="text-2xl font-bold text-heading">Which registers do you want to map users to?</h2>
                <p className="mt-1 text-sm text-muted-foreground">The template will be pre-filled with the Register IDs and boundaries of the registers you select.</p>
                {!loading && hiddenCount > 0 && noticeOpen && (
                  <div role="note" className="mt-4 flex items-start gap-2.5 rounded-md border border-info-foreground/20 bg-info px-4 py-3 text-sm">
                    <Info className="mt-0.5 size-4 shrink-0 text-info-foreground" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-heading">Only registers without enrollment dates are shown here.</p>
                      <p className="mt-0.5 text-muted-foreground">
                        Registers that already have enrollment dates set can't be selected, so they won't appear in this list.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNoticeOpen(false)}
                      aria-label="Dismiss"
                      className="ml-auto shrink-0 rounded-sm p-0.5 text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                )}
                {loading ? (
                  <Loader text="Loading registers…" />
                ) : (
                  <RegisterPicker registers={selectable} selected={selected} onChange={setSelected} newIds={newIds} />
                )}
              </>
            )}

            {step === 1 && (
              <>
                <h2 className="text-2xl font-bold text-heading">When should attendance start and end for these users?</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Users can be marked Present or Absent from their enrollment date until their de-enrollment date. If a user starts on a later day or stops before the event ends, enter that user's date in the Enrollment Date or De-enrollment Date column of the generated template.
                </p>
                {!events.length ? (
                  <DateField
                    id="enrollment-date"
                    label="Enrollment Date"
                    value={oneDate}
                    onChange={setEnrollmentDate}
                    hint="The campaign start date is selected by default. You can change it if needed."
                  />
                ) : (
                  <>
                  {events.length > 1 && <SameCheckbox label="Use the same enrollment date for all events" checked={datesMode === "same"} onChange={(on) => setDatesMode(on ? "same" : "different")} />}
                  <EventTable
                    columns={["Event", req("Enrollment date is"), "Enrollment date", <span className="-my-2.5 block border-l border-border py-2.5 pl-4">De-enrollment date</span>]}
                    template={DATE_TABLE}
                  >
                    {dateRows.map((e) => (
                      <EventRow key={e.name} template={DATE_TABLE}>
                        <span className="self-center text-sm font-semibold text-foreground">
                          {e.name}
                          <span className="mt-0.5 block text-xs font-normal text-[#505A5F]">{e.all ? (noCommonDay ? "No day when every event is running" : `All running ${range(e.from, e.to)}`) : `Runs ${range(e.from, e.to)}`}</span>
                        </span>
                        <DigitSelect
                          label={`Enrollment date for ${e.name}`}
                          options={[SAME_FOR_USERS, PER_USER]}
                          value={modeOf(e)}
                          onChange={(mode) => setEventModes((m) => ({ ...m, [e.name]: mode }))}
                        />
                        {modeOf(e) === SAME_FOR_USERS ? (
                          <div className="self-center">
                            <input
                              type="date"
                              aria-label={`Date for ${e.name}`}
                              value={dateOf(e)}
                              onChange={(ev) => setEventDates((d) => ({ ...d, [e.name]: ev.target.value }))}
                              aria-invalid={!!eventError(e) || undefined}
                              aria-describedby={eventError(e) ? errorId(e) : undefined}
                              min={noCommonDay && e.all ? undefined : e.from}
                              max={noCommonDay && e.all ? undefined : e.to}
                              className={`h-10 w-full rounded border bg-card px-3 text-sm text-foreground ${eventError(e) ? "border-[#B91900]" : "border-[#505A5F]"}`}
                            />
                            {eventError(e) && (
                              <p id={errorId(e)} className="mt-1 text-xs font-semibold text-[#B91900]">
                                {eventError(e)}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="self-start">
                            <span className="inline-block rounded-xs bg-muted px-2 py-1 text-xs font-semibold text-foreground">
                              Set an enrollment date for every user on each tab of the generated template: Frontline Workers, Attendance Markers and Attendance Approvers.
                            </span>
                          </span>
                        )}
                        <span className="-my-2 self-stretch border-l border-border py-2 pl-4">
                          <span className="inline-block rounded-xs bg-muted px-2 py-1 text-xs font-semibold text-foreground">
                            Fill this in the template only for users who leave before the event ends.
                          </span>
                        </span>
                      </EventRow>
                    ))}
                  </EventTable>
                  </>
                )}

                {!events.length && <AlertCard
                  className="mt-4"
                  variant="default"
                  label="Info"
                  style={{ maxWidth: "none" }}
                  textStyle={{ color: "#363636" }}
                  text="Nothing to set here. In the generated template, add a De-enrollment Date only for users who leave before the event ends. Leave it blank for everyone else."
                />}
              </>
            )}

            {step === 2 && (
              <>
                <h2 className="text-2xl font-bold text-heading">Which users work in the same team?</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Users with the same team code work together in one team.
                </p>
                {teamInfoOpen && (
                  <div className="relative mt-4">
                    <AlertCard
                      variant="default"
                      label="Info"
                      style={{ maxWidth: "none" }}
                      text="Add a team code for each user in the template. You can leave it blank."
                      textStyle={{ color: "#363636", paddingRight: "2rem" }}
                    />
                    <button
                      type="button"
                      onClick={() => setTeamInfoOpen(false)}
                      aria-label="Close info"
                      className="absolute right-3 top-3 rounded-sm p-1 text-[#363636] hover:bg-black/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </>
            )}
            </div>
          </div>
        </div>
      </main>

      <FlowFooter>
        {single ? (
          <Link to={`/attendance/registers/${single}?from=manage`} className={backButtonClass}>
            <ChevronLeft className="size-4" /> Back
          </Link>
        ) : step > 0 ? (
          <button onClick={() => setStep((s) => s - 1)} className={backButtonClass}>
            <ChevronLeft className="size-4" /> Back
          </button>
        ) : (
          <Link to="/attendance" className={backButtonClass}>
            <ChevronLeft className="size-4" /> Back
          </Link>
        )}
        <button disabled={!canContinue} onClick={next} className={primaryButtonClass}>
          {single ? "Generate Template" : step === LAST_STEP ? "Review Template" : "Next"}
        </button>
      </FlowFooter>
    </AppShell>
  );
}
