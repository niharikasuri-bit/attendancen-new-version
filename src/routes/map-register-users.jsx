import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { AppShell, Breadcrumb, FlowFooter } from "@/components/app-shell";
import { backButtonClass, primaryButtonClass } from "@/components/flow-controls";
import { Filters, NotMappedUsers, useUserFilters } from "@/components/register-users";
import { attendanceActions, getRegisters, localIsoDate, unmappedUsers, useAttendanceStore } from "@/lib/attendance-store";
import { DigitSelect, EventRow, EventTable, Stepper, req } from "./customize-template";

// Mapping users to one register from View Register: tick users at the register's boundary, then set their
// enrollment date. No template file: the users are mapped straight away.
const STEPS = [
  { id: "users", label: "Users" },
  { id: "dates", label: "Dates" },
];
const SAME_FOR_USERS = "Same date for all users";
const PER_USER = "Different date for each user";
const DATE_TABLE = "minmax(180px,1fr) minmax(240px,1fr) minmax(200px,1fr)";
const USER_DATES = "minmax(200px,2fr) minmax(160px,1fr) minmax(200px,1fr)";

const shortDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const longDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
// "FIELD_SUPPORT" -> "Field support"; falls back to the user type.
const roleName = (u) => (u.role ? u.role.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : u.type);
const plural = (n, word) => `${n} ${n === 1 ? word : `${word}s`}`;

export default function MapRegisterUsers() {
  const { registerId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const store = useAttendanceStore();
  const register = useMemo(() => getRegisters(store).find((r) => r.id === registerId), [store, registerId]);
  const waiting = useMemo(() => (register ? unmappedUsers(register, store.users, store.skippedUsers) : []), [register, store.users, store.skippedUsers]);
  const back = `/attendance/registers/${registerId}?from=manage`;

  // Users ticked on View Register come in already ticked, and then the flow starts on Dates.
  const preset = (params.get("users") ?? "").split(",").filter(Boolean);
  const [picked, setPicked] = useState(() => new Set(preset));
  const [step, setStep] = useState(preset.length ? 1 : 0);
  const userFilters = useUserFilters();
  const filters = useMemo(() => ({ query: userFilters.query, types: userFilters.types }), [userFilters.query, userFilters.types]);
  const chosen = waiting.filter((u) => picked.has(u.workerId));

  // The register belongs to one event: its dates bound every enrollment date.
  const event = register?.event && register.eventFrom && register.eventTo ? { name: register.event, from: register.eventFrom, to: register.eventTo } : null;
  const [mode, setMode] = useState(SAME_FOR_USERS);
  const [date, setDate] = useState(() => event?.from ?? localIsoDate());
  const [userDates, setUserDates] = useState({});
  const dateOfUser = (u) => userDates[u.workerId] ?? date;
  const outside = (d) => !d || (event && (d < event.from || d > event.to));
  const rangeError = event ? `Choose a date between ${shortDate(event.from)} and ${longDate(event.to)}, when ${event.name} runs.` : "Choose a date.";
  const datesValid = mode === SAME_FOR_USERS ? !outside(date) : chosen.every((u) => !outside(dateOfUser(u)));
  const canContinue = step === 0 ? chosen.length > 0 : datesValid;

  const next = () => {
    if (step === 0) return setStep(1);
    const entries = chosen.map((u) => ({ ...u, enrollmentDate: mode === SAME_FOR_USERS ? date : dateOfUser(u) }));
    attendanceActions.mapUnmappedUsers(register, entries);
    navigate(back, { state: { toast: `${plural(entries.length, "user")} mapped successfully` } });
  };

  return (
    <AppShell>
      <main className="min-w-0 flex-1 bg-muted/40 px-6 pb-28 pt-4">
        <div className="w-full">
          <Breadcrumb
            items={[
              { label: "Home", to: "/campaign" },
              { label: "Attendance Setup & Management", to: "/attendance" },
              { label: "View Register", to: back },
              { label: "Map Users" },
            ]}
          />
          <h1 className="mt-3 font-condensed text-3xl font-bold text-heading">Map Users</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Map users to {[register?.name, register?.boundaryName].filter(Boolean).join(", ") || "this register"}
            {event ? `, for ${event.name}` : ""}.
          </p>

          <Stepper steps={STEPS} current={step} onSelect={(i) => (i === 0 || chosen.length) && setStep(i)} />

          <div className="mt-5 rounded-lg border border-border bg-card px-8 py-6">
            {step === 0 && (
              <>
                <h2 className="text-2xl font-bold text-heading">Which users do you want to map to this register?</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Users added to {register?.boundaryName || "this register's boundary"} who are not on this register yet.
                </p>
                {waiting.length ? (
                  <div className="mt-5">
                    <NotMappedUsers filters={filters} filterBar={<Filters idPrefix="map-users" {...userFilters} />} list={waiting} picked={picked} setPicked={setPicked} />
                  </div>
                ) : (
                  <div className="mt-5 rounded-md border border-[#D6D5D4] bg-[#FAFAFA] px-5 py-6 text-sm text-foreground">
                    No users at {register?.boundaryName || "this boundary"} are waiting to be mapped. Add them in{" "}
                    <Link to="/users" className="font-medium text-primary underline">
                      User Management
                    </Link>{" "}
                    first.
                  </div>
                )}
              </>
            )}

            {step === 1 && (
              <>
                <h2 className="text-2xl font-bold text-heading">From which date should attendance be marked for these users?</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {plural(chosen.length, "user")} will be mapped. They can be marked Present or Absent from their enrollment date.
                </p>
                <EventTable columns={["Event", req("Enrollment date is"), "Enrollment date"]} template={DATE_TABLE}>
                  <EventRow template={DATE_TABLE}>
                    <span className="self-center text-sm font-semibold text-foreground">
                      {event?.name ?? "This register"}
                      {event && <span className="mt-0.5 block text-xs font-normal text-[#505A5F]">Runs {shortDate(event.from)} to {longDate(event.to)}</span>}
                    </span>
                    <DigitSelect label="Enrollment date is" options={[SAME_FOR_USERS, PER_USER]} value={mode} onChange={setMode} />
                    {mode === SAME_FOR_USERS ? (
                      <div className="self-center">
                        <input
                          type="date"
                          aria-label="Enrollment date for all users"
                          value={date}
                          min={event?.from}
                          max={event?.to}
                          onChange={(e) => setDate(e.target.value)}
                          aria-invalid={outside(date) || undefined}
                          aria-describedby={outside(date) ? "date-error-all" : undefined}
                          className={`h-10 w-full rounded border bg-card px-3 text-sm text-foreground ${outside(date) ? "border-[#B91900]" : "border-[#505A5F]"}`}
                        />
                        {outside(date) && (
                          <p id="date-error-all" className="mt-1 text-xs font-semibold text-[#B91900]">
                            {rangeError}
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="self-center text-sm text-[#505A5F]">Set below for each user.</span>
                    )}
                  </EventRow>
                </EventTable>

                {mode === PER_USER && (
                  <EventTable columns={["User", "Role", req("Enrollment date")]} template={USER_DATES}>
                    {chosen.map((u) => {
                      const d = dateOfUser(u);
                      const bad = outside(d);
                      return (
                        <EventRow key={u.workerId} template={USER_DATES}>
                          <span className="self-center text-sm font-semibold text-foreground">
                            {u.name}
                            <span className="mt-0.5 block text-xs font-normal text-[#505A5F]">{u.workerId}</span>
                          </span>
                          <span className="self-center text-sm text-foreground">{roleName(u)}</span>
                          <div className="self-center">
                            <input
                              type="date"
                              aria-label={`Enrollment date for ${u.name}`}
                              value={d}
                              min={event?.from}
                              max={event?.to}
                              onChange={(e) => setUserDates((m) => ({ ...m, [u.workerId]: e.target.value }))}
                              aria-invalid={bad || undefined}
                              aria-describedby={bad ? `date-error-${u.workerId}` : undefined}
                              className={`h-10 w-full rounded border bg-card px-3 text-sm text-foreground ${bad ? "border-[#B91900]" : "border-[#505A5F]"}`}
                            />
                            {bad && (
                              <p id={`date-error-${u.workerId}`} className="mt-1 text-xs font-semibold text-[#B91900]">
                                {rangeError}
                              </p>
                            )}
                          </div>
                        </EventRow>
                      );
                    })}
                  </EventTable>
                )}
              </>
            )}
          </div>
        </div>
      </main>
      <FlowFooter>
        {step === 0 ? (
          <Link to={back} className={backButtonClass}>
            <ChevronLeft className="size-4" /> Back
          </Link>
        ) : (
          <button onClick={() => setStep(0)} className={backButtonClass}>
            <ChevronLeft className="size-4" /> Back
          </button>
        )}
        <button disabled={!canContinue} onClick={next} className={primaryButtonClass}>
          {step === 0 ? "Next" : "Map Users"}
        </button>
      </FlowFooter>
    </AppShell>
  );
}
