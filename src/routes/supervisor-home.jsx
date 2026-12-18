import { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, ChevronRight, Download } from "lucide-react";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { JudgeDialog } from "@/components/check-day-dialog";
import { Alert, FolderTabs, Stat, StatStrip, SupervisorLayout, Toast } from "@/components/supervisor-ui";
import {
  DAYS,
  DAY_RULE,
  PERIODS,
  SESSIONS,
  SUP_REGISTERS,
  SUPERVISOR,
  TODAY,
  daysOf,
  issuesOf,
  markLabel,
  markOf,
  money,
  registerStats,
  statusOf,
  supervisorActions,
  useSupervisorStore,
  workersOf,
} from "@/lib/supervisor-data";
import { downloadSimpleSheet } from "@/lib/templates";

// The proximity supervisor's work, as the PRD sets it out in two parts:
// Review mid-period (correct who is on a register, judge the days outside the rule)
// and Approve (one approval and one download per LGA per period; approval closes the period).
// Their own attendance is a separate place in the side menu (/supervisor/me).
const primaryButton =
  "inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-6 text-base font-medium text-primary-foreground hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-border disabled:text-muted-foreground";
const outlineButton =
  "inline-flex h-10 items-center justify-center gap-2 rounded-md border border-primary bg-white px-6 text-base font-medium text-primary hover:bg-[#FBEEE8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const th = "px-4 py-3 text-sm font-bold text-heading";
const td = "px-4 py-3 text-sm text-foreground";
const regName = (r) => `${r.boundary}, ${r.team}`;
const regLink = (r, period) => `/supervisor/registers/${encodeURIComponent(r.id)}?period=${period.k}`;
const chip = (cls, text) => <span className={`rounded-xs px-2 py-0.5 text-xs font-semibold ${cls}`}>{text}</span>;
const OK = "bg-[#F1FFF8] text-[#00703C]";
const WARN = "bg-[#FFF9F0] text-[#7A4D00]";
const INFO = "bg-chip text-heading";

/** One file for the registers and period chosen: one row per worker per day, as the attendance export. */
function exportAttendance(store, regs, period, name) {
  const days = daysOf(period).filter((d) => d.n <= TODAY);
  const rows = [];
  for (const r of regs)
    for (const w of workersOf(store, r))
      for (const d of days) {
        const m = markOf(store, r, w, d.n);
        if (m.off) continue;
        rows.push([r.id, r.boundary, r.team, period.label, d.date, w.id, w.name, w.role, m.value ? markLabel(m.value) : "Not marked", m.edited ? "Yes" : "No"]);
      }
  downloadSimpleSheet(name, "Attendance", ["Register ID", "Boundary", "Team", "Period", "Date", "User ID", "Worker", "Role", "Attendance", "Edited"], rows, {
    action: "Register Downloaded",
    details: `${regs.length} ${regs.length === 1 ? "register" : "registers"} downloaded for ${period.label}.`,
    user: SUPERVISOR.name,
    role: SUPERVISOR.role,
  });
}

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

/**
 * Approve with the terms spelled out, as in the original prototype: what was reviewed, the evidence,
 * the edits, and that approval closes the period. The drawn signature is deprioritised in the PRD:
 * the record keeps the name and the time.
 */
function ApproveDialog({ rows, period, onClose, onSaved }) {
  const [agree, setAgree] = useState(false);
  const [comment, setComment] = useState("");
  const one = rows.length === 1;
  const days = rows.reduce((n, x) => n + x.st.present, 0);
  const people = rows.reduce((n, x) => n + x.st.attendees, 0);
  const judged = rows.reduce((n, x) => n + x.judged, 0);
  const value = rows.reduce((n, x) => n + x.st.payable, 0);
  const edits = rows.reduce((n, x) => n + x.st.edits, 0);
  const regs = rows.map((x) => x.r);
  const terms = [
    <>
      I have reviewed <b>{days} present days</b> across <b>{people} workers</b> on {one ? "1 register" : `${rows.length} registers`} for {period.label}, {period.from} - {period.to}.
    </>,
    <>
      I have seen the evidence behind each marked day: times, face checks and where it was marked
      {judged ? (
        <>
          , and judged the <b>{judged}</b> {judged === 1 ? "day" : "days"} outside the rule
        </>
      ) : null}
      .
    </>,
    edits ? (
      <>
        I accept the <b>{edits}</b> {edits === 1 ? "change" : "changes"} made after marking, each with a logged reason.
      </>
    ) : (
      <>No day was changed after it was marked.</>
    ),
    <>
      I accept this becomes the basis of payment: <b>{money(value)}</b> at the rates in force for {period.label}.
    </>,
    <>I understand attendance and workers can no longer be changed for {period.label} once approved, and the days go to the bill.</>,
  ];
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogTitle className="text-2xl font-bold leading-[1.14] text-heading">{one ? `Approve ${regName(regs[0])}` : `Approve ${rows.length} Registers`}</DialogTitle>
        <DialogDescription className="text-sm text-[#363636]">Read what you are agreeing to. Tick to agree, then approve.</DialogDescription>
        <ol className="mt-1 grid list-decimal gap-1.5 pl-5 text-sm text-[#363636]">
          {terms.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ol>
        <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-md border border-border px-3 py-3 text-sm text-[#363636]">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-4 accent-[#C84C0E]" />
          <span>
            I am <b>{SUPERVISOR.name}, {SUPERVISOR.role.toLowerCase()}</b>, and I agree to all of the above.
            <span className="block text-xs text-muted-foreground">Your name and the time are kept on {one ? "this register" : "these registers"} and in the Audit Log.</span>
          </span>
        </label>
        <div className="mt-2">
          <label htmlFor="ap-comment" className="text-sm font-medium text-foreground">
            Comment <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <textarea id="ap-comment" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} className="mt-1 w-full rounded-md border border-[#505A5F] px-3 py-2 text-sm" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <button type="button" onClick={onClose} className={outlineButton}>
            Cancel
          </button>
          <button
            type="button"
            disabled={!agree}
            onClick={() => {
              supervisorActions.approve(regs, period, comment.trim());
              onSaved(one ? `${regName(regs[0])} approved for ${period.label}.` : `${rows.length} registers approved for ${period.label}.`);
              onClose();
            }}
            className={primaryButton}
          >
            Agree and Approve
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Part 1 · Review mid-period. */
function Review({ all, onJudge, store }) {
  const running = PERIODS.find((p) => p.state === "running");
  const now = all.filter((x) => x.period.k === running.k);
  const items = all.filter((x) => x.status.state !== "approved").flatMap((x) => x.issues);
  const changes = now.reduce((n, x) => n + x.st.edits, 0);
  return (
    <div className="grid grid-cols-1 gap-5">
      <p className="text-base leading-[1.37] text-muted-foreground">
        Correct the register while the period is still open: who is on it, and the days the rule could not settle on its own. Every change needs a reason and goes to the Audit Log.
      </p>
      <div>
        <StatStrip>
          <Stat label="Days elapsed in the period" value={`${TODAY - running.days[0] + 1} of ${running.days.length}`} />
          <Stat label="Registers" value={SUP_REGISTERS.length} />
          <Stat label="Days outside the rule" value={items.length} tone={items.length ? "error" : undefined} />
          <Stat label="Changes this period" value={changes} />
        </StatStrip>
      </div>

      <section aria-labelledby="rule-h">
        <h3 id="rule-h" className="text-lg font-bold leading-[1.14] text-heading">
          Days Outside the Rule <span className="text-base font-normal text-muted-foreground">({items.length})</span>
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {DAY_RULE} Accept a day and it counts and reaches the bill; reject it and it does not. Either way the reason goes to the Audit Log.
        </p>
        {items.length === 0 ? (
          <p className="mt-3 rounded-md border border-border px-4 py-4 text-sm text-[#363636]">Every day so far meets the rule or has been judged.</p>
        ) : (
          <ul className="mt-3 overflow-hidden rounded-md border border-border">
            {items.map((it) => (
              <li key={it.id} className="flex flex-wrap items-center gap-4 border-b border-border px-4 py-3 last:border-0">
                <div className="min-w-0 flex-1">
                  <p className="text-base font-bold leading-[1.37] text-foreground">
                    {it.worker.name}, {DAYS[it.day - 1].date}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    <Link to={regLink(it.reg, it.period)} className="text-primary underline">
                      {regName(it.reg)}
                    </Link>{" "}
                    · {it.period.label} · Present for {SESSIONS.filter((_, i) => it.sessions[i]).join(", ")} only
                  </p>
                </div>
                <button type="button" onClick={() => onJudge(it)} className={outlineButton} aria-label={`Judge this day: ${it.worker.name}, ${DAYS[it.day - 1].date}`}>
                  Judge This Day
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="regs-h">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 id="regs-h" className="text-lg font-bold leading-[1.14] text-heading">
              Registers in {running.label}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {running.from} - {running.to}. Open a register to change a day or move, replace or de-enroll a worker.
            </p>
          </div>
          <button
            type="button"
            className={outlineButton}
            onClick={() => exportAttendance(store, SUP_REGISTERS, running, `Attendance_Export_Toro_${running.label.replace(" ", "")}.xlsx`)}
          >
            <Download className="size-5" aria-hidden="true" /> Attendance Export
          </button>
        </div>
        <div className="mt-3 overflow-x-auto rounded-md border border-border">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <caption className="sr-only">Registers in {running.label}</caption>
            <thead>
              <tr className="border-b border-border bg-muted">
                <th scope="col" className={th}>Register</th>
                <th scope="col" className={th}>Marked by</th>
                <th scope="col" className={`${th} text-right`}>Workers</th>
                <th scope="col" className={`${th} text-right`}>Days marked</th>
                <th scope="col" className={th}>Outside the rule</th>
                <th scope="col" className={`${th} text-right`}>Your changes</th>
                <th scope="col" className={th}>
                  <span className="sr-only">Open</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {now.map(({ r, st, issues }) => (
                <tr key={r.id} className="border-b border-border last:border-0">
                  <td className={td}>
                    <Link to={regLink(r, running)} className="font-medium text-primary underline">
                      {regName(r)}
                    </Link>
                    <span className="block text-xs text-muted-foreground">{r.id}</span>
                  </td>
                  <td className={td}>{r.marker}</td>
                  <td className={`${td} text-right tabular-nums`}>{st.workers}</td>
                  <td className={`${td} text-right tabular-nums`}>
                    {st.daysMarked} of {st.daysSoFar}
                  </td>
                  <td className={td}>{issues.length ? chip(WARN, `${issues.length} to judge`) : chip(OK, "None")}</td>
                  <td className={`${td} text-right tabular-nums`}>{st.edits}</td>
                  <td className={`${td} text-right`}>
                    <Link to={regLink(r, running)} aria-label={`Open ${regName(r)}`} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                      Open <ChevronRight className="size-4" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/** Part 2 · Approve: per LGA per period, select all, approve together, one download. */
function Approve({ all, store, onDone }) {
  const closed = PERIODS.find((p) => p.state === "closed");
  const [pk, setPk] = useState(closed.k);
  const [view, setView] = useState("pending");
  const [picked, setPicked] = useState(() => new Set());
  const [dialog, setDialog] = useState(false);
  const period = PERIODS.find((p) => p.k === pk);
  const rows = all.filter((x) => x.period.k === pk);
  const running = period.state === "running";
  const pending = rows.filter((x) => x.status.state !== "approved");
  const approved = rows.filter((x) => x.status.state === "approved");
  const shown = view === "pending" ? pending : approved;
  const selectable = (x) => !running && x.status.state !== "approved" && x.st.ready;
  const chosen = pending.filter((x) => picked.has(x.r.id) && selectable(x));
  const sum = (list, k) => list.reduce((n, x) => n + x.st[k], 0);
  const toggle = (id) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  return (
    <div className="grid grid-cols-1 gap-5">
      <p className="text-base leading-[1.37] text-muted-foreground">One approval and one download per LGA per period. Approval is what closes the period: after it, days and workers can no longer be changed.</p>
      <div className="flex flex-wrap items-end gap-6">
        <div>
          <label htmlFor="ap-period" className="text-sm font-medium text-foreground">
            Billing period
          </label>
          <select
            id="ap-period"
            value={pk}
            onChange={(e) => {
              setPk(Number(e.target.value));
              setPicked(new Set());
            }}
            className="mt-1 block h-10 w-96 rounded-md border border-[#505A5F] bg-white px-3 text-sm"
          >
            {PERIODS.map((p) => (
              <option key={p.k} value={p.k}>
                {p.label}, {p.from} - {p.to} ({p.state === "running" ? "running" : "closed"})
              </option>
            ))}
          </select>
        </div>
        <StatStrip>
          <Stat label="Registers" value={rows.length} />
          <Stat label="Attendees" value={sum(rows, "attendees")} />
          <Stat label="Person days" value={sum(rows, "present")} />
          <Stat label="At stake" value={money(sum(rows, "payable"))} />
        </StatStrip>
      </div>

      {running && (
        <Alert tone="info" title={`${period.label} Is Still Running`}>
          A register cannot be approved mid-period: the days are not final and the bill would be wrong. Review and fix days now; approval opens when the period closes on {period.to}.
        </Alert>
      )}

      <div>
        <div role="group" aria-label="Status" className="flex gap-2">
          {[
            ["pending", "Pending", pending.length],
            ["approved", "Approved", approved.length],
          ].map(([k, t, n]) => (
            <button
              key={k}
              type="button"
              aria-pressed={view === k}
              onClick={() => setView(k)}
              className={`rounded-md border px-4 py-2 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                view === k ? "border-primary bg-[#FBEEE8] font-bold text-[#A84009]" : "border-border bg-white font-medium text-[#363636] hover:bg-muted"
              }`}
            >
              {t} <span className="font-normal tabular-nums">({n})</span>
            </button>
          ))}
        </div>

        {view === "pending" && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-t-md border border-b-0 border-border bg-[#FAFAFA] px-4 py-3">
            <span className="text-sm text-[#363636]" aria-live="polite">
              {chosen.length
                ? `${chosen.length} ${chosen.length === 1 ? "register" : "registers"} selected · ${sum(chosen, "present")} person days · ${money(sum(chosen, "payable"))}`
                : running
                  ? "Nothing can be approved until the period closes."
                  : "Select registers to approve together."}
            </span>
            <div className="flex flex-wrap gap-3">
              <button type="button" className={outlineButton} onClick={() => exportAttendance(store, rows.map((x) => x.r), period, `Toro_LGA_${period.label.replace(" ", "")}.xlsx`)}>
                <Download className="size-5" aria-hidden="true" /> Download LGA Register
              </button>
              <button type="button" disabled={!chosen.length} onClick={() => setDialog(true)} className={primaryButton}>
                {chosen.length === 1 ? "Approve Register" : "Approve Registers"}
              </button>
            </div>
          </div>
        )}

        {shown.length === 0 ? (
          <p className={`${view === "pending" ? "rounded-b-md" : "mt-3 rounded-md"} border border-border bg-white px-4 py-8 text-center text-sm text-muted-foreground`}>
            {view === "pending" ? `Every register for ${period.label} has been approved.` : `Approve a register and it lands here, ready for the bill.`}
          </p>
        ) : (
          <div className={`overflow-x-auto border border-border ${view === "pending" ? "rounded-b-md" : "mt-3 rounded-md"}`}>
            <table className="w-full min-w-[980px] border-collapse text-left">
              <caption className="sr-only">
                {view === "pending" ? "Pending" : "Approved"} registers for {period.label}
              </caption>
              <thead>
                <tr className="border-b border-border bg-muted">
                  {view === "pending" && (
                    <th scope="col" className="w-12 px-4 py-3">
                      <Tick
                        checked={pending.filter(selectable).length > 0 && pending.filter(selectable).every((x) => picked.has(x.r.id))}
                        disabled={!pending.some(selectable)}
                        label="Select all registers that can be approved"
                        onChange={() => {
                          const ok = pending.filter(selectable);
                          setPicked(ok.every((x) => picked.has(x.r.id)) ? new Set() : new Set(ok.map((x) => x.r.id)));
                        }}
                      />
                    </th>
                  )}
                  <th scope="col" className={th}>Register</th>
                  <th scope="col" className={th}>Marked by</th>
                  <th scope="col" className={`${th} text-right`}>Attendees</th>
                  <th scope="col" className={`${th} text-right`}>Person days</th>
                  <th scope="col" className={`${th} text-right`}>Value</th>
                  <th scope="col" className={th}>Evidence</th>
                  <th scope="col" className={th}>Status</th>
                  <th scope="col" className={th}>
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((x) => {
                  const { r, st, status, issues } = x;
                  return (
                    <tr key={r.id} className="border-b border-border last:border-0">
                      {view === "pending" && (
                        <td className="px-4 py-3">
                          <Tick checked={picked.has(r.id) && selectable(x)} disabled={!selectable(x)} label={`Select ${regName(r)}`} onChange={() => toggle(r.id)} />
                        </td>
                      )}
                      <td className={td}>
                        <Link to={regLink(r, period)} className="font-medium text-primary underline">
                          {regName(r)}
                        </Link>
                        <span className="block text-xs text-muted-foreground">{r.id}</span>
                      </td>
                      <td className={td}>{r.marker}</td>
                      <td className={`${td} text-right tabular-nums`}>{st.attendees}</td>
                      <td className={`${td} text-right tabular-nums`}>{st.present}</td>
                      <td className={`${td} text-right tabular-nums`}>{money(st.payable)}</td>
                      <td className={td}>
                        {issues.length ? chip(WARN, `${issues.length} to judge`) : chip(OK, "Clean")}
                        {st.edits > 0 && <span className="ml-1">{chip(INFO, `${st.edits} edited`)}</span>}
                      </td>
                      <td className={td}>
                        {status.state === "approved" ? (
                          <>
                            {chip(OK, "Approved")}
                            <span className="mt-0.5 block text-xs text-muted-foreground">
                              {status.by}, {new Date(status.at).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}
                            </span>
                          </>
                        ) : running ? (
                          chip(INFO, "Running")
                        ) : (
                          <>
                            {chip(INFO, "Pending")}
                            {issues.length > 0 && <span className="mt-0.5 block text-xs text-muted-foreground">Judge the days first</span>}
                          </>
                        )}
                      </td>
                      <td className={`${td} text-right`}>
                        <Link to={regLink(r, period)} aria-label={`Open ${regName(r)}`} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                          Open <ChevronRight className="size-4" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {dialog && (
        <ApproveDialog
          rows={chosen}
          period={period}
          onClose={() => setDialog(false)}
          onSaved={(msg) => {
            setPicked(new Set());
            setView("approved");
            onDone(msg);
          }}
        />
      )}
    </div>
  );
}

export default function SupervisorHome() {
  const store = useSupervisorStore();
  const [params, setParams] = useSearchParams();
  const [toast, setToast] = useState("");
  const [judge, setJudge] = useState(null);
  const closeToast = useCallback(() => setToast(""), []);
  const tab = params.get("tab") === "approve" ? "approve" : "review";
  const all = PERIODS.flatMap((period) =>
    SUP_REGISTERS.map((r) => {
      const judged = store.edits.filter((e) => e.register === r.id && e.from === "O" && period.days.includes(e.day)).length;
      return { r, period, st: registerStats(store, r, period), status: statusOf(store, r, period), issues: issuesOf(store, r, period), judged };
    }),
  );
  const toJudge = all.filter((x) => x.status.state !== "approved").reduce((n, x) => n + x.issues.length, 0);
  const pendingClosed = all.filter((x) => x.period.state === "closed" && x.status.state !== "approved").length;
  const tabs = [
    { id: "review", label: `Review${toJudge ? ` (${toJudge})` : ""}` },
    { id: "approve", label: `Approve${pendingClosed ? ` (${pendingClosed})` : ""}` },
  ];
  return (
    <AppShell>
      <SupervisorLayout>
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "My Work" }]} />
        <div>
          <h1 className="font-condensed text-[40px] font-bold leading-[1.14] text-heading">My Work</h1>
          <p className="mt-2 text-base leading-[1.37] text-muted-foreground">
            Every register in {SUPERVISOR.area} · Today is {DAYS[TODAY - 1].date} 2026
          </p>
        </div>
        <section aria-label="My work" className="mt-2 min-w-0">
          <FolderTabs tabs={tabs} active={tab} onChange={(t) => setParams(t === "approve" ? { tab: "approve" } : {})} idPrefix="work" />
          <div id="work-panel" role="tabpanel" style={{ minWidth: 0 }} aria-labelledby={`work-tab-${tab}`} className="rounded-b-xl rounded-tr-xl border border-border bg-card px-6 py-6">
            {tab === "review" ? <Review all={all} store={store} onJudge={setJudge} /> : <Approve all={all} store={store} onDone={setToast} />}
          </div>
        </section>
        {judge && <JudgeDialog item={judge} onClose={() => setJudge(null)} onSaved={setToast} />}
      </SupervisorLayout>
      <Toast text={toast} onClose={closeToast} />
    </AppShell>
  );
}
