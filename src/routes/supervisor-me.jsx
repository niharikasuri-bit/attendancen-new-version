import { useCallback, useEffect, useState } from "react";
import { CircleCheck, Clock, ScanFace } from "lucide-react";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AboutBox, Stat, StatStrip, SupervisorLayout, Toast } from "@/components/supervisor-ui";
import { DAYS, OWN_APPROVAL, PERIOD, PERIODS, SESSION, SUPERVISOR, TODAY, ownDays, supervisorActions, useSupervisorStore } from "@/lib/supervisor-data";

// The proximity supervisor's own attendance. Kept apart from the registers they look after:
// they check in like everyone else, and their days are approved one level up, never by themselves.
const primaryButton =
  "inline-flex h-10 min-w-[160px] items-center justify-center gap-2 rounded-md bg-primary px-6 text-base font-medium text-primary-foreground hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";
const outlineButton =
  "inline-flex h-10 min-w-[160px] items-center justify-center gap-2 rounded-md border border-primary bg-white px-6 text-base font-medium text-primary hover:bg-[#FBEEE8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const th = "px-4 py-3 text-sm font-bold text-heading";
const td = "px-4 py-3 text-sm text-foreground";
const approver = SUPERVISOR.reportsTo.split(",")[0];


/** Check in for today. The face check starts as soon as the popup opens; the PIN is the fallback. */
function CheckInDialog({ open, onClose, onDone }) {
  const [step, setStep] = useState("checking"); // checking | matched | pin
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  useEffect(() => {
    if (!open || step !== "checking") return;
    const t = setTimeout(() => setStep("matched"), 1500);
    return () => clearTimeout(t);
  }, [open, step]);
  const close = () => {
    setStep("checking");
    setPin("");
    setPinError("");
    onClose();
  };
  const confirm = (method) => {
    supervisorActions.checkIn(method);
    onDone("You are checked in for today, 07:12.");
    close();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-w-md">
        <DialogTitle className="text-2xl font-bold leading-[1.14] text-heading">Check In</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {step === "pin" ? "Enter your 4-digit PIN to check in." : "Look at the camera. Your face is checked against your photo."}
        </DialogDescription>
        {step !== "pin" ? (
          <>
            <div className={`mt-2 grid justify-items-center gap-3 rounded-md border px-4 py-8 text-center ${step === "matched" ? "border-[#B8E2CB] bg-[#F1FFF8]" : "border-border bg-[#FAFAFA]"}`}>
              {step === "matched" ? (
                <CircleCheck className="size-14 text-[#00703C]" aria-hidden="true" />
              ) : (
                <ScanFace className="size-14 animate-pulse text-primary" aria-hidden="true" />
              )}
              <p role="status" className="text-base font-medium text-foreground">
                {step === "checking" ? "Checking your face…" : "Face matched, 94%"}
              </p>
            </div>
            <button type="button" onClick={() => setStep("pin")} className="justify-self-start text-sm text-primary underline">
              Face check not working? Use your PIN
            </button>
            <div className="mt-1 grid grid-cols-2 gap-3">
              <button type="button" onClick={close} className={outlineButton}>
                Cancel
              </button>
              <button type="button" disabled={step !== "matched"} onClick={() => confirm("Face matched, 94%")} className={primaryButton}>
                Check In
              </button>
            </div>
          </>
        ) : (
          <form
            className="mt-2 grid gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!/^\d{4}$/.test(pin)) return setPinError("Enter your 4-digit PIN.");
              confirm("PIN");
            }}
          >
            <label htmlFor="own-pin" className="text-sm font-medium text-foreground">
              PIN
            </label>
            <input
              id="own-pin"
              autoFocus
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
              <button type="button" onClick={() => setStep("checking")} className={outlineButton}>
                Try Face Check
              </button>
              <button type="submit" className={primaryButton}>
                Check In
              </button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Today's own attendance, always at the top: one line and one button. */
function TodayBar({ store, onDone }) {
  const [open, setOpen] = useState(false);
  const today = ownDays(store).find((d) => d.n === TODAY)?.rec;
  const done = today?.out;
  return (
    <section
      aria-labelledby="today-h"
      className={`flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-card px-5 py-4 ${today ? "border-border" : "border-primary"}`}
    >
      <div className="flex items-center gap-3">
        <span className={`grid size-10 shrink-0 place-items-center rounded-full ${today ? "bg-[#F1FFF8] text-[#00703C]" : "bg-[#FBEEE8] text-primary"}`} aria-hidden="true">
          {today ? <CircleCheck className="size-5" /> : <Clock className="size-5" />}
        </span>
        <div>
          <h2 id="today-h" className="text-base font-bold text-heading">
            My attendance today, {DAYS[TODAY - 1].date}
          </h2>
          <p role="status" className="text-sm text-[#363636]">
            {!today && `You have not checked in. Check-in is open ${SESSION.opens} to ${SESSION.closes}.`}
            {today && !done && `Checked in at ${today.in} (${today.method.startsWith("PIN") ? "PIN" : "face check"}). Check out when you finish the day.`}
            {done && `Checked in ${today.in}, checked out ${today.out}. Waiting for ${approver} to approve.`}
          </p>
        </div>
      </div>
      {!today && (
        <button type="button" onClick={() => setOpen(true)} className={primaryButton}>
          Check In
        </button>
      )}
      {today && !done && (
        <button
          type="button"
          onClick={() => {
            supervisorActions.checkOut();
            onDone("You are checked out, 17:45.");
          }}
          className={primaryButton}
        >
          Check Out
        </button>
      )}
      <CheckInDialog open={open} onClose={() => setOpen(false)} onDone={onDone} />
    </section>
  );
}

function MyAttendance({ store }) {
  const days = ownDays(store).filter((d) => !d.future);
  const left = PERIOD.days.length - days.length;
  return (
    <div className="grid gap-4">
      <AboutBox title="How you mark your own attendance">
        <ol className="grid gap-x-6 gap-y-1 sm:grid-cols-3">
          <li>
            <b>1. Check in</b> between {SESSION.opens} and {SESSION.closes} with a face check, or your PIN.
          </li>
          <li>
            <b>2. Check out</b> when you finish the day.
          </li>
          <li>
            <b>3. {approver}</b> approves your days at the end of the period.
          </li>
        </ol>
      </AboutBox>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left">
          <caption className="sr-only">My days in this period so far</caption>
          <thead>
            <tr className="border-y border-border bg-muted">
              {["Date", "Check-in", "Check-out", "Confirmed by", "Status"].map((h) => (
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
                  {d.date}
                  {d.n === TODAY && <span className="ml-2 rounded-xs bg-chip px-1.5 py-0.5 text-[11px] font-semibold text-heading">Today</span>}
                </td>
                <td className={td}>{d.rec?.in ?? "—"}</td>
                <td className={td}>{d.rec?.out ?? "—"}</td>
                <td className={td}>{d.rec ? (d.rec.method.startsWith("PIN") ? "PIN" : "Face check") : "—"}</td>
                <td className={td}>
                  {!d.rec ? (
                    <span className="text-muted-foreground">Not checked in</span>
                  ) : !d.rec.out ? (
                    <span className="text-muted-foreground">Checked in</span>
                  ) : (
                    <span className="rounded-xs bg-[#FFF8E5] px-2 py-0.5 text-xs font-semibold text-[#7A4D00]">Waiting for approval</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {left > 0 && <p className="text-sm text-muted-foreground">{left} more days in this period.</p>}
      <div>
        <h3 className="text-sm font-bold text-heading">Earlier periods</h3>
        <ul className="mt-2 grid gap-2">
          {PERIODS.filter((p) => p.state === "closed").map((p) => {
            const done = ownDays(store, p).filter((d) => d.rec).length;
            const ok = OWN_APPROVAL[p.k];
            return (
              <li key={p.k} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border px-4 py-3 text-sm">
                <span>
                  <b>{p.label}</b>, {p.from} - {p.to} · {done} of {p.days.length} days present
                </span>
                {ok ? (
                  <span className="rounded-xs bg-[#F1FFF8] px-2 py-0.5 text-xs font-semibold text-[#00703C]">
                    Approved by {ok.by} on {ok.at}
                  </span>
                ) : (
                  <span className="rounded-xs bg-[#FFF8E5] px-2 py-0.5 text-xs font-semibold text-[#7A4D00]">Waiting for approval</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}


export default function SupervisorMe() {
  const store = useSupervisorStore();
  const [toast, setToast] = useState("");
  const closeToast = useCallback(() => setToast(""), []);
  const days = ownDays(store);
  const present = days.filter((d) => d.rec).length;
  const soFar = days.filter((d) => !d.future).length;
  return (
    <AppShell>
      <SupervisorLayout>
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "My Attendance" }]} />
        <div>
          <h1 className="font-condensed text-[40px] font-bold leading-[1.14] text-heading">My Attendance</h1>
          <p className="mt-2 text-base leading-[1.37] text-muted-foreground">
          {SUPERVISOR.name}, {SUPERVISOR.role} · {PERIOD.label}, {PERIOD.from} - {PERIOD.to}
          </p>
        </div>
        <div className="grid gap-4">
          <TodayBar store={store} onDone={setToast} />
          <div>
            <StatStrip>
              <Stat label="Days present" value={`${present} of ${soFar}`} tone={present < soFar ? "error" : undefined} />
              <Stat label="Days left in the period" value={days.length - soFar} />
              <Stat label="Approved by" value={approver} />
            </StatStrip>
          </div>
          <section className="rounded-lg border border-border bg-card p-4">
            <MyAttendance store={store} />
          </section>
        </div>
      </SupervisorLayout>
      <Toast text={toast} onClose={closeToast} />
    </AppShell>
  );
}
