import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, ChevronRight, CircleAlert, CircleCheck, Clock, ScanFace } from "lucide-react";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AboutBox, FolderTabs, Stat, StatStrip, Toast } from "@/components/supervisor-ui";
import { DAYS, PERIOD, SESSION, SUP_REGISTERS, SUPERVISOR, TODAY, ownDays, registerStats, statusOf, supervisorActions, useSupervisorStore } from "@/lib/supervisor-data";
import { ReturnDialog } from "@/routes/supervisor-register";

const primaryButton =
  "inline-flex h-10 min-w-[160px] items-center justify-center gap-2 rounded-sm bg-primary px-4 text-sm font-medium text-primary-foreground hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";
const outlineButton =
  "inline-flex h-10 min-w-[160px] items-center justify-center gap-2 rounded-sm border border-primary bg-white px-4 text-sm font-medium text-primary hover:bg-[#FBEEE8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const th = "px-4 py-3 text-xs font-bold text-heading";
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
        <DialogTitle className="font-condensed text-2xl font-bold text-heading">Check In</DialogTitle>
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
  const today = ownDays(store)[TODAY - 1].rec;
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
  const left = DAYS.length - days.length;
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
            <tr className="bg-muted">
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
    </div>
  );
}

const STATUS = {
  review: { text: "In review", cls: "bg-chip text-heading" },
  returned: { text: "Returned", cls: "bg-[#FFF8E5] text-[#7A4D00]" },
  approved: { text: "Approved", cls: "bg-[#F1FFF8] text-[#00703C]" },
};

/** Checkbox drawn like the ones on View Register: orange tick on white. */
function Tick({ checked, disabled, onChange, label }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`grid size-5 place-items-center rounded-xs border-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed ${
        disabled ? "border-[#B1B4B6] bg-[#EEEEEE]" : checked ? "border-primary bg-white text-primary" : "border-[#505A5F] bg-white"
      }`}
    >
      {checked && <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />}
    </button>
  );
}

function ApproveDialog({ regs, onClose, onSaved }) {
  const one = regs.length === 1;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle className="font-condensed text-2xl font-bold text-heading">{one ? "Approve Register" : "Approve Registers"}</DialogTitle>
        <DialogDescription className="text-sm text-[#363636]">
          {one ? `${regs[0].boundary}, ${regs[0].team}` : `${regs.length} registers`} for {PERIOD.label}, {PERIOD.from} - {PERIOD.to}. Once approved, attendance and workers on{" "}
          {one ? "this register" : "these registers"} can no longer be changed, and the days go to the bill.
        </DialogDescription>
        <ul className="mt-2 grid gap-1 text-sm text-[#363636]">
          {regs.map((r) => (
            <li key={r.id}>
              {r.boundary}, {r.team} <span className="text-muted-foreground">({r.id})</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button type="button" onClick={onClose} className={outlineButton}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              supervisorActions.approve(regs);
              onSaved(one ? `${regs[0].boundary}, ${regs[0].team} approved.` : `${regs.length} registers approved.`);
              onClose();
            }}
            className={primaryButton}
          >
            {one ? "Approve Register" : "Approve Registers"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Registers({ store, onDone }) {
  const [picked, setPicked] = useState(() => new Set());
  const [dialog, setDialog] = useState(null); // approve | return
  const rows = SUP_REGISTERS.map((r) => ({ r, st: registerStats(store, r), status: statusOf(store, r) })).sort((a, b) => !!a.st.markedToday - !!b.st.markedToday);
  // A register can be picked when every day so far is marked and it is not approved yet.
  const open = rows.filter((x) => x.st.ready && x.status.state !== "approved");
  const chosen = rows.filter((x) => picked.has(x.r.id)).map((x) => x.r);
  const all = open.length > 0 && open.every((x) => picked.has(x.r.id));
  const toggle = (id) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const done = (msg) => {
    setPicked(new Set());
    onDone(msg);
  };
  return (
    <div className="grid gap-4">
      <p className="text-sm text-[#363636]">
        Open a register to check each worker's days, change a day, or move, replace or de-enroll a worker. Every change needs a reason and is saved in the Audit Log. When a
        register is right, tick it and approve it. Approve all your registers together, once for {PERIOD.label}.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-muted-foreground" aria-live="polite">
          {chosen.length ? `${chosen.length} ${chosen.length === 1 ? "register" : "registers"} selected` : [`${open.length} ready to approve`, rows.some((x) => x.status.state === "approved") && `${rows.filter((x) => x.status.state === "approved").length} approved`, `${rows.filter((x) => !x.st.ready && x.status.state !== "approved").length} still being marked`].filter(Boolean).join(" · ")}
        </span>
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={!chosen.length} onClick={() => setDialog("return")} className={`${outlineButton} disabled:cursor-not-allowed disabled:border-[#B1B4B6] disabled:bg-[#EEEEEE] disabled:text-muted-foreground`}>
            {chosen.length === 1 ? "Return Register" : "Return Registers"}
          </button>
          <button type="button" disabled={!chosen.length} onClick={() => setDialog("approve")} className={primaryButton}>
            {chosen.length === 1 ? "Approve Register" : "Approve Registers"}
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] border-collapse text-left">
          <caption className="sr-only">Registers in your wards</caption>
          <thead>
            <tr className="bg-muted">
              <th scope="col" className="w-12 px-4 py-3">
                <Tick
                  checked={all}
                  disabled={!open.length}
                  label="Select all registers ready to approve"
                  onChange={() => setPicked(all ? new Set() : new Set(open.map((x) => x.r.id)))}
                />
              </th>
              <th scope="col" className={th}>Team</th>
              <th scope="col" className={th}>Marked by</th>
              <th scope="col" className={th}>Today</th>
              <th scope="col" className={`${th} text-right`}>Absent today</th>
              <th scope="col" className={`${th} text-right`}>Your changes</th>
              <th scope="col" className={th}>Status</th>
              <th scope="col" className={th}>
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ r, st, status }) => {
              const to = `/supervisor/registers/${encodeURIComponent(r.id)}`;
              const canPick = st.ready && status.state !== "approved";
              return (
                <tr key={r.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                  <td className="px-4 py-3">
                    <Tick checked={picked.has(r.id)} disabled={!canPick} label={`Select ${r.boundary}, ${r.team}`} onChange={() => toggle(r.id)} />
                  </td>
                  <td className={td}>
                    <Link to={to} className="font-medium text-primary underline">
                      {r.boundary}, {r.team}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      {r.id} · {st.workers} workers
                    </span>
                  </td>
                  <td className={td}>{r.marker}</td>
                  <td className={td}>
                    {st.markedToday ? (
                      <span className="rounded-xs bg-[#F1FFF8] px-2 py-0.5 text-xs font-semibold text-[#00703C]">All {st.markedToday} marked</span>
                    ) : (
                      <span className="rounded-xs bg-[#FFF4F4] px-2 py-0.5 text-xs font-semibold text-[#B91900]">Not submitted</span>
                    )}
                  </td>
                  <td className={`${td} text-right tabular-nums`}>{st.markedToday ? st.absentToday : "—"}</td>
                  <td className={`${td} text-right tabular-nums`}>{st.edits}</td>
                  <td className={td}>
                    <span className={`rounded-xs px-2 py-0.5 text-xs font-semibold ${STATUS[status.state].cls}`}>{STATUS[status.state].text}</span>
                    {!st.ready && status.state !== "approved" && <span className="mt-0.5 block text-xs text-muted-foreground">Can be approved once every day is marked</span>}
                  </td>
                  <td className={`${td} text-right`}>
                    <Link to={to} aria-label={`Open ${r.boundary}, ${r.team}`} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                      Open <ChevronRight className="size-4" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {dialog === "approve" && <ApproveDialog regs={chosen} onClose={() => setDialog(null)} onSaved={done} />}
      {dialog === "return" && <ReturnDialog regs={chosen} onClose={() => setDialog(null)} onSaved={done} />}
    </div>
  );
}

export default function SupervisorHome() {
  const store = useSupervisorStore();
  const [params, setParams] = useSearchParams();
  const [toast, setToast] = useState("");
  const closeToast = useCallback(() => setToast(""), []);
  const tab = params.get("tab") === "mine" ? "mine" : "registers";
  const all = SUP_REGISTERS.map((r) => ({ r, st: registerStats(store, r) }));
  const workers = SUP_REGISTERS.reduce((n, r) => n + r.workers.length, 0);
  const markedToday = all.reduce((n, x) => n + x.st.markedToday, 0);
  const absentToday = all.reduce((n, x) => n + x.st.absentToday, 0);
  const missing = all.filter((x) => !x.st.markedToday);
  const myDays = ownDays(store).filter((d) => d.rec).length;
  const tabs = [
    { id: "registers", label: `Registers (${SUP_REGISTERS.length})` },
    { id: "mine", label: "My Attendance" },
  ];

  return (
    <AppShell>
      <main className="min-w-0 flex-1 bg-muted/40 px-6 pb-12 pt-4">
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Attendance" }]} />
        <h1 className="mt-3 font-condensed text-3xl font-bold text-heading">Attendance</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {SUPERVISOR.name}, {SUPERVISOR.role} · {SUPERVISOR.area} · {PERIOD.label}, {PERIOD.from} - {PERIOD.to}
        </p>

        <div className="mt-4 grid gap-4">
          <TodayBar store={store} onDone={setToast} />

          {missing.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-[#F3C1BB] bg-[#FFF4F4] px-5 py-3 text-sm text-[#363636]">
              <CircleAlert className="size-5 shrink-0 text-[#B91900]" aria-hidden="true" />
              <span>
                {missing.map((x, i) => (
                  <span key={x.r.id}>
                    {i > 0 && ", "}
                    <b>
                      {x.r.boundary}, {x.r.team}
                    </b>{" "}
                    ({x.r.marker})
                  </span>
                ))}{" "}
                {missing.length === 1 ? "has" : "have"} not submitted today's attendance.
              </span>
              <Link to={`/supervisor/registers/${encodeURIComponent(missing[0].r.id)}`} className="font-medium text-primary underline">
                Open Register
              </Link>
            </div>
          )}

          <div>
            <StatStrip>
              <Stat label="Registers" value={SUP_REGISTERS.length} />
              <Stat label="Marked today" value={`${markedToday} of ${workers}`} tone={markedToday < workers ? "error" : undefined} />
              <Stat label="Absent today" value={absentToday} />
              <Stat label="Your changes" value={store.edits.length + (store.roster ?? []).length} />
              <Stat label="My days present" value={`${myDays} of ${TODAY}`} tone={myDays < TODAY ? "error" : undefined} />
            </StatStrip>
          </div>

          <section className="rounded-lg border border-border bg-card p-4">
            <FolderTabs tabs={tabs} active={tab} onChange={(id) => setParams(id === "mine" ? { tab: "mine" } : {}, { replace: true })} idPrefix="sup" />
            <div id="sup-panel" role="tabpanel" aria-labelledby={`sup-tab-${tab}`} className="rounded-b-lg rounded-tr-lg border border-border p-4">
              {tab === "mine" ? <MyAttendance store={store} /> : <Registers store={store} onDone={setToast} />}
            </div>
          </section>
        </div>
      </main>
      <Toast text={toast} onClose={closeToast} />
    </AppShell>
  );
}
