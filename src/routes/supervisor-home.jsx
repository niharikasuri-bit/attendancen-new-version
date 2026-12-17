import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronRight, CircleCheck, Clock, ScanFace, UserX } from "lucide-react";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CheckDayDialog } from "@/components/check-day-dialog";
import { Stat, StatStrip, SupervisorLayout, Toast } from "@/components/supervisor-ui";
import { DAYS, PERIOD, SESSION, SUP_REGISTERS, SUPERVISOR, issuesOf, registerStats, statusOf, supervisorActions, useSupervisorStore } from "@/lib/supervisor-data";

// The proximity supervisor's work, set out like the approval inboxes in HR products:
// first what needs them (exceptions), then the registers that are clean and ready to approve.
// Their own attendance is a separate place in the side menu (/supervisor/me).
const primaryButton =
  "inline-flex h-10 min-w-[160px] items-center justify-center gap-2 rounded-sm bg-primary px-4 text-sm font-medium text-primary-foreground hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";
const outlineButton =
  "inline-flex h-10 min-w-[160px] items-center justify-center gap-2 rounded-sm border border-primary bg-white px-4 text-sm font-medium text-primary hover:bg-[#FBEEE8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const th = "px-4 py-3 text-xs font-bold text-heading";
const td = "px-4 py-3 text-sm text-foreground";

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

const regName = (r) => `${r.boundary}, ${r.team}`;
const regLink = (r) => `/supervisor/registers/${encodeURIComponent(r.id)}`;
const smallOutline =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border border-primary bg-white px-3 text-sm font-medium text-primary hover:bg-[#FBEEE8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

const KIND = {
  missing: { Icon: Clock, cls: "bg-[#FFF4F4] text-[#B91900]", tag: "Not submitted" },
  face: { Icon: ScanFace, cls: "bg-[#FFF8E5] text-[#7A4D00]", tag: "Face check" },
  absent: { Icon: UserX, cls: "bg-chip text-heading", tag: "Absent today" },
};

function Card({ id, title, count, text, children, action }) {
  return (
    <section aria-labelledby={id} className="rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <h2 id={id} className="font-condensed text-xl font-bold text-heading">
            {title} <span className="font-sans text-base font-medium text-muted-foreground">({count})</span>
          </h2>
          {text && <p className="mt-0.5 text-sm text-[#363636]">{text}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Exceptions first: one row per thing, one clear action, gone once handled. */
function Attention({ items, onCheck, onDone }) {
  return (
    <Card id="attention-h" title="Needs Your Attention" count={items.length} text={items.length ? "A register can be approved once nothing on it is left here." : null}>
      {items.length === 0 ? (
        <p className="flex items-center gap-2 px-5 py-6 text-sm text-[#363636]">
          <CircleCheck className="size-5 text-[#00703C]" aria-hidden="true" /> Nothing to check. Every register so far is marked and checked.
        </p>
      ) : (
        <ul>
          {items.map((it) => {
            const k = KIND[it.type];
            return (
              <li key={it.id} className="flex flex-wrap items-center gap-4 border-b border-border px-5 py-3.5 last:border-0">
                <span className={`grid size-9 shrink-0 place-items-center rounded-full ${k.cls}`} aria-hidden="true">
                  <k.Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-foreground">
                    {it.type === "missing" && `${regName(it.reg)} has not submitted today's attendance`}
                    {it.type === "face" && `${it.worker.name}, ${DAYS[it.day - 1].date}: face check did not pass`}
                    {it.type === "absent" && `${it.worker.name} is absent today`}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {it.type === "missing" ? (
                      <>
                        {it.reg.marker} marks this team · Check-in closes at {SESSION.closes}
                        {it.reminded && " · Reminder sent"}
                      </>
                    ) : (
                      <>
                        <Link to={regLink(it.reg)} className="text-primary underline">
                          {regName(it.reg)}
                        </Link>{" "}
                        · {it.what}
                      </>
                    )}
                  </p>
                </div>
                <div className="flex gap-2">
                  {it.type === "missing" ? (
                    <>
                      <button
                        type="button"
                        disabled={it.reminded}
                        onClick={() => {
                          supervisorActions.remind(it.reg);
                          onDone(`Reminder sent to ${it.reg.marker}.`);
                        }}
                        className={`${smallOutline} disabled:cursor-not-allowed disabled:border-border disabled:text-muted-foreground disabled:hover:bg-white`}
                      >
                        {it.reminded ? "Reminder Sent" : `Remind ${it.reg.marker.split(" ")[0]}`}
                      </button>
                      <Link to={regLink(it.reg)} className={smallOutline}>
                        Open Register
                      </Link>
                    </>
                  ) : (
                    <button type="button" onClick={() => onCheck(it)} className={smallOutline} aria-label={`Check this day: ${it.worker.name}, ${DAYS[it.day - 1].date}`}>
                      Check This Day
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/** Clean registers: every day marked, nothing left to check. Approve them together. */
function ReadyToApprove({ rows, onDone }) {
  const [picked, setPicked] = useState(() => new Set(rows.map((x) => x.r.id)));
  const [dialog, setDialog] = useState(false);
  const live = rows.filter((x) => picked.has(x.r.id));
  const chosen = live.map((x) => x.r);
  const all = rows.length > 0 && live.length === rows.length;
  const toggle = (id) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  return (
    <Card
      id="ready-h"
      title="Ready to Approve"
      count={rows.length}
      text={rows.length ? "Every day so far is marked and nothing is left to check." : null}
      action={
        rows.length > 0 && (
          <button type="button" disabled={!chosen.length} onClick={() => setDialog(true)} className={primaryButton}>
            {chosen.length === 1 ? "Approve Register" : `Approve ${chosen.length || ""} Registers`.replace("  ", " ")}
          </button>
        )
      }
    >
      {rows.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">No register is ready yet. A register shows here once every day is marked and nothing on it needs your attention.</p>
      ) : (
        <div className="overflow-x-auto px-5 py-3">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <caption className="sr-only">Registers ready to approve</caption>
            <thead>
              <tr className="bg-muted">
                <th scope="col" className="w-12 px-4 py-3">
                  <Tick checked={all} label="Select all registers ready to approve" onChange={() => setPicked(all ? new Set() : new Set(rows.map((x) => x.r.id)))} />
                </th>
                <th scope="col" className={th}>Team</th>
                <th scope="col" className={th}>Marked by</th>
                <th scope="col" className={`${th} text-right`}>Present days</th>
                <th scope="col" className={`${th} text-right`}>Absent days</th>
                <th scope="col" className={`${th} text-right`}>Your changes</th>
                <th scope="col" className={th}>
                  <span className="sr-only">Open</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ r, st }) => (
                <tr key={r.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <Tick checked={picked.has(r.id)} label={`Select ${regName(r)}`} onChange={() => toggle(r.id)} />
                  </td>
                  <td className={td}>
                    <span className="font-medium">{regName(r)}</span>
                    <span className="block text-xs text-muted-foreground">
                      {r.id} · {st.workers} workers
                    </span>
                  </td>
                  <td className={td}>{r.marker}</td>
                  <td className={`${td} text-right tabular-nums`}>{st.present}</td>
                  <td className={`${td} text-right tabular-nums`}>{st.absent}</td>
                  <td className={`${td} text-right tabular-nums`}>{st.edits}</td>
                  <td className={`${td} text-right`}>
                    <Link to={regLink(r)} aria-label={`Open ${regName(r)}`} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                      Open <ChevronRight className="size-4" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {dialog && (
        <ApproveDialog
          regs={chosen}
          onClose={() => setDialog(false)}
          onSaved={(msg) => {
            setPicked(new Set());
            onDone(msg);
          }}
        />
      )}
    </Card>
  );
}

/** Registers not ready (something left to check) and those already approved, so every register can be reached. */
function OtherRegisters({ rows }) {
  if (!rows.length) return null;
  return (
    <Card id="other-h" title="Other Registers" count={rows.length}>
      <ul>
        {rows.map(({ r, st, status, issues }) => (
          <li key={r.id} className="flex flex-wrap items-center gap-4 border-b border-border px-5 py-3 last:border-0">
            <div className="min-w-0 flex-1">
              <Link to={regLink(r)} className="text-sm font-medium text-primary underline">
                {regName(r)}
              </Link>
              <span className="block text-xs text-muted-foreground">
                {r.id} · {st.workers} workers · Marked by {r.marker}
              </span>
            </div>
            {status.state === "approved" ? (
              <span className="rounded-xs bg-[#F1FFF8] px-2 py-0.5 text-xs font-semibold text-[#00703C]">Approved</span>
            ) : (
              <span className="rounded-xs bg-[#FFF4F4] px-2 py-0.5 text-xs font-semibold text-[#B91900]">
                {issues.length} {issues.length === 1 ? "thing" : "things"} to check
              </span>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function SupervisorHome() {
  const store = useSupervisorStore();
  const [toast, setToast] = useState("");
  const [check, setCheck] = useState(null);
  const closeToast = useCallback(() => setToast(""), []);
  const rows = SUP_REGISTERS.map((r) => ({ r, st: registerStats(store, r), status: statusOf(store, r), issues: issuesOf(store, r) }));
  const pending = rows.filter((x) => x.status.state !== "approved");
  const order = { missing: 0, face: 1, absent: 2 };
  const items = pending.flatMap((x) => x.issues).sort((a, b) => order[a.type] - order[b.type]);
  const ready = pending.filter((x) => x.st.ready && x.issues.length === 0);
  const other = rows.filter((x) => !ready.includes(x));
  const workers = rows.reduce((n, x) => n + x.st.workers, 0);
  const markedToday = rows.reduce((n, x) => n + x.st.markedToday, 0);

  return (
    <AppShell>
      <SupervisorLayout>
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "My Work" }]} />
        <h1 className="mt-3 font-condensed text-3xl font-bold text-heading">My Work</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {SUPERVISOR.area} · {PERIOD.label}, {PERIOD.from} - {PERIOD.to}
        </p>
        <div className="mt-4 grid gap-4">
          <div>
            <StatStrip>
              <Stat label="Registers" value={rows.length} />
              <Stat label="Marked today" value={`${markedToday} of ${workers}`} tone={markedToday < workers ? "error" : undefined} />
              <Stat label="To check" value={items.length} tone={items.length ? "error" : undefined} />
              <Stat label="Approved" value={rows.filter((x) => x.status.state === "approved").length} />
            </StatStrip>
          </div>
          <Attention items={items} onCheck={setCheck} onDone={setToast} />
          <ReadyToApprove key={ready.map((x) => x.r.id).join()} rows={ready} onDone={setToast} />
          <OtherRegisters rows={other} />
        </div>
        {check && <CheckDayDialog item={check} onClose={() => setCheck(null)} onSaved={setToast} />}
      </SupervisorLayout>
      <Toast text={toast} onClose={closeToast} />
    </AppShell>
  );
}
