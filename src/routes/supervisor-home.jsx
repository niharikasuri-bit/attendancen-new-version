import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CircleCheck, ScanFace } from "lucide-react";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AboutBox, FolderTabs, PersonaCard, Stat, StatStrip } from "@/components/supervisor-ui";
import { DAYS, PERIOD, SESSION, SUP_REGISTERS, SUPERVISOR, TODAY, ownDays, registerStats, supervisorActions, useSupervisorStore } from "@/lib/supervisor-data";

const primaryButton =
  "inline-flex h-10 min-w-[160px] items-center justify-center gap-2 rounded-sm bg-primary px-4 text-sm font-medium text-primary-foreground hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";
const outlineButton =
  "inline-flex h-10 min-w-[160px] items-center justify-center gap-2 rounded-sm border border-primary bg-white px-4 text-sm font-medium text-primary hover:bg-[#FBEEE8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const th = "px-4 py-3 text-xs font-bold text-heading";
const td = "px-4 py-3 text-sm text-foreground";

/** Check in for today: face check first, PIN if the face does not match. */
function CheckInDialog({ open, onClose }) {
  const [step, setStep] = useState("start"); // start | checking | matched | pin
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  const close = () => {
    setStep("start");
    setPin("");
    setPinError("");
    onClose();
  };
  const scan = () => {
    setStep("checking");
    setTimeout(() => setStep("matched"), 1200);
  };
  const confirm = (method) => {
    supervisorActions.checkIn(method);
    close();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-w-md">
        <DialogTitle className="font-condensed text-2xl font-bold text-heading">Check In</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {DAYS[TODAY - 1].date} 2026, Session 1. Check-in is open from {SESSION.opens} to {SESSION.closes}.
        </DialogDescription>
        {step !== "pin" ? (
          <div className="mt-2 grid justify-items-center gap-3 rounded-md border border-border bg-[#FAFAFA] px-4 py-6 text-center">
            {step === "matched" ? <CircleCheck className="size-12 text-[#00703C]" aria-hidden="true" /> : <ScanFace className="size-12 text-primary" aria-hidden="true" />}
            <p role="status" className="text-sm font-medium text-foreground">
              {step === "start" && "Take a face check to confirm it is you."}
              {step === "checking" && "Checking your face…"}
              {step === "matched" && "Face matched, 94%."}
            </p>
            {step === "start" && (
              <button type="button" onClick={scan} className={primaryButton}>
                Start Face Check
              </button>
            )}
            {step !== "matched" && (
              <button type="button" onClick={() => setStep("pin")} className="text-sm text-primary underline">
                Face does not match? Use your PIN
              </button>
            )}
          </div>
        ) : (
          <form
            className="mt-2 grid gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!/^\d{4}$/.test(pin)) return setPinError("Enter your 4-digit PIN.");
              confirm("PIN, face did not match");
            }}
          >
            <label htmlFor="own-pin" className="text-sm font-medium text-foreground">
              PIN
            </label>
            <input
              id="own-pin"
              inputMode="numeric"
              maxLength={4}
              autoComplete="off"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, ""));
                setPinError("");
              }}
              aria-invalid={!!pinError}
              aria-describedby={pinError ? "own-pin-error" : undefined}
              className="h-10 w-40 rounded-md border border-[#505A5F] px-3 text-base tracking-[0.4em]"
            />
            {pinError && (
              <p id="own-pin-error" className="text-sm text-[#B91900]">
                {pinError}
              </p>
            )}
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setStep("start")} className={outlineButton}>
                Back to Face Check
              </button>
              <button type="submit" className={primaryButton}>
                Check In
              </button>
            </div>
          </form>
        )}
        {step !== "pin" && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <button type="button" onClick={close} className={outlineButton}>
              Cancel
            </button>
            <button type="button" disabled={step !== "matched"} onClick={() => confirm("Face matched, 94%")} className={primaryButton}>
              Check In
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function MyAttendance({ store }) {
  const [open, setOpen] = useState(false);
  const days = ownDays(store);
  const today = days[TODAY - 1].rec;
  return (
    <div className="grid gap-4">
      <AboutBox title="How you mark your own attendance">
        <ol className="list-decimal space-y-1 pl-5">
          <li>
            Check in between {SESSION.opens} and {SESSION.closes}.
          </li>
          <li>Take a face check. If your face does not match, use your PIN instead.</li>
          <li>Check out when you finish the day. You record your own check-out.</li>
          <li>At the end of the period, {SUPERVISOR.reportsTo} approves your days.</li>
        </ol>
      </AboutBox>

      <section aria-labelledby="today-h" className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border px-5 py-4">
        <div>
          <h3 id="today-h" className="font-condensed text-lg font-bold text-heading">
            Today, {DAYS[TODAY - 1].date} 2026
          </h3>
          <p className="text-sm text-muted-foreground">
            Session 1 · Check-in {SESSION.opens} to {SESSION.closes}
          </p>
          <p role="status" className="mt-1 text-sm text-foreground">
            {!today && "You have not checked in yet."}
            {today && !today.out && `Checked in at ${today.in} (${today.method}). Check out when you finish.`}
            {today?.out && `Checked in at ${today.in}, checked out at ${today.out}.`}
          </p>
        </div>
        {!today && (
          <button type="button" onClick={() => setOpen(true)} className={primaryButton}>
            Check In
          </button>
        )}
        {today && !today.out && (
          <button type="button" onClick={() => supervisorActions.checkOut()} className={primaryButton}>
            Check Out
          </button>
        )}
      </section>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <caption className="sr-only">My days in this period</caption>
          <thead>
            <tr className="bg-muted">
              {["Date", "Check-in", "Check-out", "How it was confirmed", "Status", "Approval"].map((h) => (
                <th key={h} scope="col" className={th}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.n} className="border-b border-border last:border-0">
                <td className={`${td} font-medium`}>
                  {d.date} 2026{d.n === TODAY && <span className="ml-2 rounded-xs bg-chip px-1.5 py-0.5 text-[11px] font-semibold text-heading">Today</span>}
                </td>
                <td className={td}>{d.rec?.in ?? "—"}</td>
                <td className={td}>{d.rec?.out ?? "—"}</td>
                <td className={td}>{d.rec?.method ?? "—"}</td>
                <td className={td}>
                  {d.future ? (
                    <span className="text-muted-foreground">Not started</span>
                  ) : d.rec ? (
                    <span className="rounded-xs bg-[#F1FFF8] px-2 py-0.5 text-xs font-semibold text-[#00703C]">Present</span>
                  ) : (
                    <span className="text-muted-foreground">Not checked in</span>
                  )}
                </td>
                <td className={td}>{d.rec?.out ? "Waiting for LGA Supervisor" : <span className="text-muted-foreground">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <CheckInDialog open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

function Registers({ store }) {
  return (
    <div className="grid gap-4">
      <AboutBox title="About your registers">
        <p>Team supervisors mark their teams each day. You can see every register in your wards while the period runs.</p>
        <p className="mt-2 border-t border-border pt-2">Open a register to check each worker's days. You can change a day, with a reason. Every change is kept in the register's change log and in the Audit Log.</p>
      </AboutBox>
      <p className="text-sm text-muted-foreground">{SUP_REGISTERS.length} registers · open a register to see and edit attendance</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-left">
          <caption className="sr-only">Registers in your wards</caption>
          <thead>
            <tr className="bg-muted">
              {["Register ID", "Boundary", "Team", "Marked by", "Workers", "Marked today", "Absent today", "Edits"].map((h, i) => (
                <th key={h} scope="col" className={`${th} ${i >= 4 ? "text-right" : ""}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SUP_REGISTERS.map((r) => {
              const st = registerStats(store, r);
              return (
                <tr key={r.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                  <td className={td}>
                    <Link to={`/supervisor/registers/${encodeURIComponent(r.id)}`} className="font-medium text-primary underline">
                      {r.id}
                    </Link>
                  </td>
                  <td className={td}>{r.boundary}</td>
                  <td className={td}>{r.team}</td>
                  <td className={td}>{r.marker}</td>
                  <td className={`${td} text-right tabular-nums`}>{r.workers.length}</td>
                  <td className={`${td} text-right tabular-nums`}>{st.markedToday ? `${st.markedToday} of ${r.workers.length}` : <span className="font-semibold text-[#B91900]">Not submitted</span>}</td>
                  <td className={`${td} text-right tabular-nums`}>{st.absentToday}</td>
                  <td className={`${td} text-right tabular-nums`}>{st.edits}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function SupervisorHome() {
  const store = useSupervisorStore();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "registers" ? "registers" : "mine";
  const all = SUP_REGISTERS.map((r) => ({ r, st: registerStats(store, r) }));
  const workers = SUP_REGISTERS.reduce((n, r) => n + r.workers.length, 0);
  const markedToday = all.reduce((n, x) => n + x.st.markedToday, 0);
  const absentToday = all.reduce((n, x) => n + x.st.absentToday, 0);
  const edits = store.edits.length;
  const myDays = ownDays(store).filter((d) => d.rec).length;
  const tabs = [
    { id: "mine", label: "My Attendance" },
    { id: "registers", label: `Registers (${SUP_REGISTERS.length})` },
  ];

  return (
    <AppShell>
      <main className="min-w-0 flex-1 bg-muted/40 px-6 pb-12 pt-4">
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Attendance" }]} />
        <h1 className="mt-3 font-condensed text-3xl font-bold text-heading">Attendance</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Mark your own attendance, and check and correct attendance on the registers in your wards. {PERIOD.label}, {PERIOD.from} - {PERIOD.to}.
        </p>

        <div className="mt-4">
          <StatStrip>
            <Stat label="Registers" value={SUP_REGISTERS.length} />
            <Stat label="Workers" value={workers} />
            <Stat label="Marked today" value={`${markedToday} of ${workers}`} tone={markedToday < workers ? "error" : undefined} />
            <Stat label="Absent today" value={absentToday} />
            <Stat label="Edits this period" value={edits} />
            <Stat label="My days present" value={`${myDays} of ${TODAY}`} tone={myDays < TODAY ? "error" : undefined} />
          </StatStrip>
        </div>

        <div className="mt-4 grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          <PersonaCard />
          <section className="rounded-lg border border-border bg-card p-4">
            <FolderTabs tabs={tabs} active={tab} onChange={(id) => setParams(id === "registers" ? { tab: "registers" } : {}, { replace: true })} idPrefix="sup" />
            <div id="sup-panel" role="tabpanel" aria-labelledby={`sup-tab-${tab}`} className="rounded-b-lg rounded-tr-lg border border-border p-4">
              {tab === "mine" ? <MyAttendance store={store} /> : <Registers store={store} />}
            </div>
          </section>
        </div>
      </main>
    </AppShell>
  );
}
