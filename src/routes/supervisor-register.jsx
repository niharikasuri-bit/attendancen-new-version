import { useCallback, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { Download, Pencil, UserCog } from "lucide-react";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { RadioDot } from "@/components/flow-controls";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Alert, FolderTabs, MarkChip, Stat, StatStrip, SupervisorLayout, Toast } from "@/components/supervisor-ui";
import { Evidence, JudgeDialog } from "@/components/check-day-dialog";
import { DAYS, DAY_RULE, EDIT_REASONS, SESSIONS, PERIOD, PERIODS, SUP_REGISTERS, SUPERVISOR, TODAY, WORKER_REASONS, daysOf, evidenceOf, issuesOf, markLabel, money, rateOf, markOf, periodOf, registerStats, statusOf, supervisorActions, useSupervisorStore, workersOf } from "@/lib/supervisor-data";
import { downloadSimpleSheet } from "@/lib/templates";

const th = "px-3 py-3 text-sm font-bold text-heading";
const td = "px-3 py-2.5 text-sm text-foreground";
const primaryButton =
  "inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-base font-medium text-primary-foreground hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const outlineButton =
  "inline-flex h-10 items-center justify-center rounded-md border border-primary bg-white px-6 text-base font-medium text-primary hover:bg-[#FBEEE8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const label = (v) => markLabel(v);
const stamp = (iso) =>
  new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });

/** One worker's day: the evidence behind it, and (until approved) a change with a reason. */
function EditDialog({ cell, onClose, onSaved }) {
  const [to, setTo] = useState(cell.value === "P" ? "A" : "P");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const save = (e) => {
    e.preventDefault();
    if (to === cell.value) return setError("Choose a different status to change this day.");
    if (!reason) return setError("Select a reason for this change.");
    if (reason === "Other" && !note.trim()) return setError("Describe the reason in the note.");
    supervisorActions.editMark({ reg: cell.reg, worker: cell.worker, day: cell.day, from: cell.value, to, reason, note: note.trim() });
    onSaved(`${cell.worker.name}, ${DAYS[cell.day - 1].date} changed to ${label(to)}.`);
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle className="text-2xl font-bold leading-[1.14] text-heading">{cell.readOnly ? "Day Details" : "Change Attendance"}</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {cell.worker.name}, {DAYS[cell.day - 1].date} 2026. Marked {label(cell.value)}
          {cell.edited ? " after an earlier change" : ` by ${cell.reg.marker}`}.
        </DialogDescription>
        <Evidence reg={cell.reg} worker={cell.worker} day={cell.day} value={cell.value} edit={cell.edit} />
        {cell.readOnly ? (
          <div className="mt-2 grid">
            <button type="button" onClick={onClose} className={outlineButton}>
              Close
            </button>
          </div>
        ) : (
        <form onSubmit={save} className="mt-2 grid gap-4">
          <fieldset>
            <legend className="text-sm font-medium text-foreground">Change to</legend>
            <div className="mt-2 flex gap-3">
              {["P", "A"].map((v) => (
                <label key={v} className={`flex flex-1 cursor-pointer items-center gap-2 rounded-md border px-3 py-2.5 text-sm ${to === v ? "border-primary bg-[#FBEEE8]" : "border-border"}`}>
                  <input type="radio" name="to" value={v} checked={to === v} onChange={() => setTo(v)} className="sr-only" />
                  <RadioDot selected={to === v} />
                  {label(v)}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="edit-reason" className="text-sm font-medium text-foreground">
              Reason <span className="text-[#B91900]">*</span>
            </label>
            <select
              id="edit-reason"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError("");
              }}
              className="mt-1 h-10 w-full rounded-md border border-[#505A5F] bg-white px-3 text-sm"
            >
              <option value="">Select a reason</option>
              {EDIT_REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="edit-note" className="text-sm font-medium text-foreground">
              Note {reason === "Other" ? <span className="text-[#B91900]">*</span> : <span className="font-normal text-muted-foreground">(optional)</span>}
            </label>
            <textarea id="edit-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-md border border-[#505A5F] px-3 py-2 text-sm" />
          </div>
          {error && (
            <p role="alert" className="text-sm text-[#B91900]">
              {error}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            The change is saved under your name, {SUPERVISOR.name}, with the reason, in the change log and the Audit Log.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={onClose} className={outlineButton}>
              Cancel
            </button>
            <button type="submit" className={primaryButton}>
              Save Change
            </button>
          </div>
        </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

const WORKER_CHANGES = [
  { id: "move", title: "Move to another register", text: "The worker was mapped to the wrong register." },
  { id: "replace", title: "Replace with a new worker", text: "The worker left. Someone else takes their place." },
  { id: "deenrol", title: "De-enroll", text: "The worker never came, or stopped working." },
];

/** Move, replace or de-enroll one worker from a day. Days before that day stay with the worker who worked them. */
function WorkerDialog({ reg, worker, onClose, onSaved }) {
  const [type, setType] = useState("move");
  const [to, setTo] = useState("");
  const [newName, setNewName] = useState("");
  const [from, setFrom] = useState(TODAY);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const others = SUP_REGISTERS.filter((r) => r.id !== reg.id);
  const firstDay = worker.from ?? 1;
  const save = (e) => {
    e.preventDefault();
    if (type === "move" && !to) return setError("Select the register to move this worker to.");
    if (type === "replace" && !newName.trim()) return setError("Enter the new worker's name.");
    if (!reason) return setError("Select a reason for this change.");
    if (reason === "Other" && !note.trim()) return setError("Describe the reason in the note.");
    supervisorActions.changeWorker({ reg, worker, type, from: Number(from), to, newName: newName.trim(), reason, note: note.trim() });
    const target = SUP_REGISTERS.find((r) => r.id === to);
    onSaved(
      type === "move"
        ? `${worker.name} moved to ${target.boundary}, ${target.team} from ${DAYS[from - 1].date}.`
        : type === "replace"
          ? `${worker.name} replaced by ${newName.trim()} from ${DAYS[from - 1].date}.`
          : `${worker.name} de-enrolled from ${DAYS[from - 1].date}.`,
    );
    onClose();
  };
  const field = "mt-1 h-10 w-full rounded-md border border-[#505A5F] bg-white px-3 text-sm";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogTitle className="text-2xl font-bold leading-[1.14] text-heading">Change Worker</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {worker.name}, {worker.role}. On this register from {DAYS[firstDay - 1].date}.
        </DialogDescription>
        <form onSubmit={save} className="mt-2 grid gap-4">
          <fieldset>
            <legend className="text-sm font-medium text-foreground">What do you want to do?</legend>
            <div className="mt-2 grid gap-2">
              {WORKER_CHANGES.map((c) => (
                <label key={c.id} className={`flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2.5 text-sm ${type === c.id ? "border-primary bg-[#FBEEE8]" : "border-border"}`}>
                  <input
                    type="radio"
                    name="change"
                    value={c.id}
                    checked={type === c.id}
                    onChange={() => {
                      setType(c.id);
                      setError("");
                    }}
                    className="sr-only"
                  />
                  <RadioDot selected={type === c.id} />
                  <span>
                    <span className="block font-medium text-heading">{c.title}</span>
                    <span className="block text-xs text-muted-foreground">{c.text}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {type === "move" && (
            <div>
              <label htmlFor="move-to" className="text-sm font-medium text-foreground">
                Move to <span className="text-[#B91900]">*</span>
              </label>
              <select id="move-to" value={to} onChange={(e) => (setTo(e.target.value), setError(""))} className={field}>
                <option value="">Select a register</option>
                {others.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.boundary}, {r.team} ({r.id})
                  </option>
                ))}
              </select>
            </div>
          )}
          {type === "replace" && (
            <div>
              <label htmlFor="new-name" className="text-sm font-medium text-foreground">
                New worker's name <span className="text-[#B91900]">*</span>
              </label>
              <input id="new-name" value={newName} onChange={(e) => (setNewName(e.target.value), setError(""))} className={field} />
              <p className="mt-1 text-xs text-muted-foreground">The new worker takes the role of {worker.role}.</p>
            </div>
          )}
          <div>
            <label htmlFor="from-day" className="text-sm font-medium text-foreground">
              {type === "move" ? "On the new register from" : type === "replace" ? "New worker starts on" : "De-enroll from"}{" "}
              <span className="text-[#B91900]">*</span>
            </label>
            <select id="from-day" value={from} onChange={(e) => setFrom(Number(e.target.value))} className={field}>
              {daysOf(PERIOD).filter((d) => d.n > firstDay).map((d) => (
                <option key={d.n} value={d.n}>
                  {d.date} 2026{d.n === TODAY ? " (today)" : ""}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-muted-foreground">Days before this date stay with {worker.name} on this register.</p>
          </div>
          <div>
            <label htmlFor="worker-reason" className="text-sm font-medium text-foreground">
              Reason <span className="text-[#B91900]">*</span>
            </label>
            <select id="worker-reason" value={reason} onChange={(e) => (setReason(e.target.value), setError(""))} className={field}>
              <option value="">Select a reason</option>
              {WORKER_REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="worker-note" className="text-sm font-medium text-foreground">
              Note {reason === "Other" ? <span className="text-[#B91900]">*</span> : <span className="font-normal text-muted-foreground">(optional)</span>}
            </label>
            <textarea id="worker-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-md border border-[#505A5F] px-3 py-2 text-sm" />
          </div>
          {error && (
            <p role="alert" className="text-sm text-[#B91900]">
              {error}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={onClose} className={outlineButton}>
              Cancel
            </button>
            <button type="submit" className={primaryButton}>
              Save Change
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Grid({ reg, store, period, onEdit, onJudge, onWorker, locked }) {
  const days = daysOf(period);
  const workerEdits = !locked && period.state === "running";
  const [onlyAbsent, setOnlyAbsent] = useState(false);
  const rows = workersOf(store, reg)
    .filter((w) => days.some((d) => !markOf(store, reg, w, d.n).off))
    .map((w) => ({ w, marks: days.map((d) => ({ d, ...markOf(store, reg, w, d.n) })) }))
    .filter((r) => !onlyAbsent || r.marks.some((m) => m.value === "A"));
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#363636]">
          {locked
            ? "This register is approved for this period. Select a day to see what is behind it."
            : workerEdits
              ? "Select a day to see what is behind it, or change it. Use Change Worker to move, replace or de-enroll a worker. Every change needs a reason."
              : `${period.label} has closed. Select a day to see what is behind it, or change it before you approve. Workers can only be changed in the running period.`}
        </p>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <input type="checkbox" checked={onlyAbsent} onChange={(e) => setOnlyAbsent(e.target.checked)} className="size-4 accent-[#C84C0E]" />
          Show only workers with an absence
        </label>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[800px] border-collapse text-left">
          <caption className="sr-only">Attendance by worker and day. Select a marked day to change it.</caption>
          <thead>
            <tr className="border-y border-border bg-muted">
              <th scope="col" className={th}>Worker</th>
              {days.map((d) => (
                <th key={d.n} scope="col" className={`${th} text-center ${d.n === TODAY ? "bg-[#FBEEE8]" : ""}`}>
                  {d.date}
                  {d.n === TODAY && <span className="block text-[11px] font-semibold text-primary">Today</span>}
                </th>
              ))}
              <th scope="col" className={`${th} text-right`}>Days</th>
              <th scope="col" className={`${th} text-right`}>Payable</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={days.length + 3} className="px-4 py-8 text-center text-sm text-muted-foreground">
                  No worker in this register has an absence.
                </td>
              </tr>
            )}
            {rows.map(({ w, marks }) => (
              <tr key={w.id} className="border-b border-border last:border-0">
                <th scope="row" className={`${td} font-medium`}>
                  {w.name}
                  <span className="block text-xs font-normal text-muted-foreground">{w.role}</span>
                  {w.notes.map((n) => (
                    <span key={n} className="mt-0.5 block text-xs font-normal text-[#0B4B66]">
                      {n}
                    </span>
                  ))}
                  {workerEdits && w.until == null && (
                    <button
                      type="button"
                      onClick={() => onWorker(w)}
                      aria-label={`Change worker ${w.name}`}
                      className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <UserCog className="size-3.5" aria-hidden="true" /> Change Worker
                    </button>
                  )}
                </th>
                {marks.map(({ d, value, edited, off }) => (
                  <td key={d.n} className={`px-1 py-1.5 text-center ${d.n === TODAY ? "bg-[#FBEEE8]/50" : ""}`}>
                    {off ? (
                      <span className="text-xs text-muted-foreground">
                        <span aria-hidden="true">—</span>
                        <span className="sr-only">Not on this register</span>
                      </span>
                    ) : value ? (
                      <button
                        type="button"
                        onClick={() =>
                          value === "O" && !locked
                            ? onJudge({ reg, worker: w, day: d.n, mark: { value } })
                            : onEdit({ reg, worker: w, day: d.n, value, edited, readOnly: locked, edit: store.edits.find((e) => e.register === reg.id && e.worker === w.id && e.day === d.n) })
                        }
                        aria-label={`${w.name}, ${d.date}: ${label(value)}${edited ? ", changed" : ""}. ${value === "O" && !locked ? "Judge this day" : locked ? "See details" : "See details or change"}`}
                        title={label(value)}
                        className={`group inline-flex h-8 w-10 items-center justify-center gap-0.5 rounded-sm text-sm font-bold hover:ring-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${
                          value === "P"
                            ? "bg-[#F1FFF8] text-[#00703C] hover:ring-[#00703C]"
                            : value === "O"
                              ? "border border-[#9E5F00] bg-[#FFF9F0] text-[#7A4D00] hover:ring-[#9E5F00]"
                              : "bg-[#FFF4F4] text-[#B91900] hover:ring-[#B91900]"
                        }`}
                      >
                        <span aria-hidden="true">{value}</span>
                        {!locked && <Pencil className={`size-3 ${edited ? "" : "hidden group-hover:inline group-focus-visible:inline"}`} aria-hidden="true" />}
                      </button>
                    ) : (
                      <span className="text-xs text-muted-foreground">{d.n > TODAY ? "" : "Not marked"}</span>
                    )}
                  </td>
                ))}
                <td className={`${td} text-right tabular-nums`}>
                  {marks.filter((m) => m.value === "P").length} of {marks.filter((m) => !m.off && m.d.n <= TODAY).length}
                </td>
                <td className={`${td} text-right tabular-nums`}>{money(marks.filter((m) => m.value === "P").length * rateOf(w.role))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="font-bold text-[#00703C]">P</span> Present · <span className="font-bold text-[#B91900]">A</span> Absent · <span className="font-bold text-[#7A4D00]">O</span> Outside the rule ({DAY_RULE.toLowerCase().replace(".", "")}) · <Pencil className="size-3" aria-hidden="true" /> Changed by
        you · – Not on this register that day
      </p>
    </div>
  );
}

function ChangeLog({ reg, store }) {
  const marks = (store.log ?? []).filter((e) => e.register === reg.id).map((e) => ({ ...e, kind: "mark" }));
  const people = (store.roster ?? [])
    .filter((c) => c.register === reg.id || c.to === reg.id)
    .map((c) => ({
      ...c,
      kind: "worker",
      day: c.from,
      workerName: c.worker.name,
      text:
        c.type === "move"
          ? c.register === reg.id
            ? `Moved to ${c.toLabel}`
            : `Moved here from ${c.fromLabel}`
          : c.type === "replace"
            ? `Replaced by ${c.newWorker.name}`
            : "De-enrolled",
    }));
  const rows = [...marks, ...people].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] border-collapse text-left">
        <caption className="sr-only">Change log for this register</caption>
        <thead>
          <tr className="border-y border-border bg-muted">
            {["Date & Time", "Worker", "Day", "Change", "Reason", "Changed by"].map((h) => (
              <th key={h} scope="col" className={th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">
                No changes yet. Changes you make to this register show here.
              </td>
            </tr>
          )}
          {rows.map((e) => (
            <tr key={e.id} className="border-b border-border last:border-0">
              <td className={`${td} whitespace-nowrap text-muted-foreground`}>{stamp(e.at)}</td>
              <td className={td}>{e.workerName}</td>
              <td className={td}>{DAYS[e.day - 1].date}</td>
              <td className={td}>
                {e.kind === "worker" ? (
                  <span>
                    {e.text}
                    <span className="block text-xs text-muted-foreground">From this day</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <MarkChip value={e.from} /> to <MarkChip value={e.to} />
                  </span>
                )}
              </td>
              <td className={td}>
                {e.reason}
                {e.note && <span className="block text-xs text-muted-foreground">{e.note}</span>}
              </td>
              <td className={td}>
                {e.by}
                <span className="block text-xs text-muted-foreground">{SUPERVISOR.role}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function SupervisorRegister() {
  const { registerId } = useParams();
  const [params] = useSearchParams();
  const period = periodOf(params.get("period") ?? PERIOD.k);
  const store = useSupervisorStore();
  const [tab, setTab] = useState("grid");
  const [cell, setCell] = useState(null);
  const [worker, setWorker] = useState(null);
  const [judge, setJudge] = useState(null);
  const [toast, setToast] = useState("");
  const closeToast = useCallback(() => setToast(""), []);
  const reg = SUP_REGISTERS.find((r) => r.id === registerId);
  if (!reg) return <Navigate to="/supervisor" replace />;
  const st = registerStats(store, reg, period);
  const status = statusOf(store, reg, period);
  const running = period.state === "running";
  const days = daysOf(period);
  const locked = status.state === "approved";
  const toCheck = locked ? [] : issuesOf(store, reg, period);
  const download = () => {
    const ws = workersOf(store, reg);
    const rows = ws.map((w) => [w.name, w.role, ...days.map((d) => { const m = markOf(store, reg, w, d.n); return m.off ? "Not on register" : m.value ? label(m.value) : ""; }), w.notes.join("; ")]);
    downloadSimpleSheet(`${reg.boundary}_${reg.team.replace(" ", "")}_${period.label.replace(" ", "")}.xlsx`, "Attendance", ["Worker", "Role", ...days.map((d) => d.date), "Changes"], rows, {
      action: "Register Downloaded",
      register: reg.id,
      details: `${reg.boundary}, ${reg.team} downloaded for ${period.label}.`,
      user: SUPERVISOR.name,
      role: SUPERVISOR.role,
    });
  };
  // Evidence report: one row per worker per day per session, as in the Configure to Paid prototype.
  const downloadEvidence = () => {
    const out = [];
    for (const w of workersOf(store, reg))
      for (const d of days) {
        const m = markOf(store, reg, w, d.n);
        if (m.off || !m.value) continue;
        const ev = evidenceOf(reg, w, d.n, m.value);
        const ed = store.edits.find((e) => e.register === reg.id && e.worker === w.id && e.day === d.n);
        for (const se of ev.sessions)
          out.push([ev.entry, reg.id, reg.boundary, d.date, w.id, w.name, w.role, se.name, se.present ? "Present" : "Absent", se.in ?? "", se.out ?? "", se.late ? "Late" : se.present ? "Yes" : "",
            se.face ? Math.max(...se.face.scores) : "", se.face ? se.face.scores.join(" / ") : "", se.face?.pin ? "Yes" : se.face ? "No" : "",
            se.loc ? `${se.loc.lat}, ${se.loc.lng}` : "", se.loc ? (se.loc.inside ? "Inside" : `${se.loc.km} km outside`) : "",
            label(m.value), ed ? "Yes" : "No", ed?.by ?? "", ed?.reason ?? "", ev.rate, m.value === "P" ? ev.rate : 0]);
      }
    downloadSimpleSheet(`Evidence_${reg.boundary}_${reg.team.replace(" ", "")}_${period.label.replace(" ", "")}.xlsx`, "Evidence",
      ["Entry ID", "Register ID", "Boundary", "Date", "User ID", "Worker", "Role", "Session", "Session status", "Time in", "Time out", "Within window", "Best match %", "Every attempt", "PIN fallback used", "Location", "Against boundary", "Day", "Edited", "Edited by", "Edit reason", "Daily rate", "Payable"],
      out, { action: "Evidence Report Downloaded", register: reg.id, details: `${reg.boundary}, ${reg.team} evidence for ${period.label}.`, user: SUPERVISOR.name, role: SUPERVISOR.role });
  };
  const changes = (store.log ?? []).filter((e) => e.register === reg.id).length + (store.roster ?? []).filter((c) => c.register === reg.id || c.to === reg.id).length;
  const tabs = [
    { id: "grid", label: "Attendance" },
    { id: "log", label: `Change Log (${changes})` },
  ];

  return (
    <AppShell>
      <SupervisorLayout>
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "My Work", to: "/supervisor" }, { label: "View Register" }]} />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-condensed text-[40px] font-bold leading-[1.14] text-heading">
              {reg.boundary}, {reg.team}
            </h1>
            <div className="mt-3 flex flex-wrap gap-2">
              {[reg.id, reg.event, `Marked by ${reg.marker}`].map((t) => (
                <span key={t} className="rounded-md border border-border bg-[#FAFAFA] px-2.5 py-1 text-sm font-medium text-heading">
                  {t}
                </span>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={downloadEvidence} className={`${outlineButton} gap-2`}>
              <Download className="size-5" aria-hidden="true" /> Evidence Report
            </button>
            <button type="button" onClick={download} className={`${outlineButton} gap-2`}>
              <Download className="size-5" aria-hidden="true" /> Download Register
            </button>
          </div>
        </div>

        <nav aria-label="Billing period" className="flex flex-wrap gap-2">
          {PERIODS.map((p) => {
            const on = p.k === period.k;
            const ap = statusOf(store, reg, p).state === "approved";
            return (
              <Link
                key={p.k}
                to={`?period=${p.k}`}
                aria-current={on ? "page" : undefined}
                className={`flex flex-col rounded-lg border px-5 py-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  on ? "border-primary bg-white shadow-[inset_0_-3px_0_#C84C0E]" : "border-border bg-[#F7F7F7] hover:bg-white"
                }`}
              >
                <span className={`text-base leading-[1.14] ${on ? "font-bold text-primary" : "font-medium text-[#363636]"}`}>
                  {p.label}, {p.from.slice(0, 6)} - {p.to.slice(0, 6)}
                </span>
                <span className="mt-1 text-sm text-muted-foreground">{ap ? "Approved" : p.state === "running" ? "Running, can be fixed" : "Closed, ready to approve"}</span>
              </Link>
            );
          })}
        </nav>

        {status.state === "approved" && (
          <Alert tone="success" title={`Approved for ${period.label}`}>
            Approved by {status.by} on {stamp(status.at)}. Attendance and workers for this period can no longer be changed.
            {status.comment && <span className="block">Comment: {status.comment}</span>}
          </Alert>
        )}

        {toCheck.length > 0 && (
          <Alert tone="warning" title={`${toCheck.length} ${toCheck.length === 1 ? "Day" : "Days"} Outside the Rule`}>
            <span>{DAY_RULE} Accept or reject {toCheck.length === 1 ? "this day" : "each day"}, with a reason, before the register can be approved.</span>
            <ul className="mt-3 grid gap-2">
              {toCheck.map((it) => (
                <li key={it.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-white px-4 py-2.5">
                  <span>
                    <b>
                      {it.worker.name}, {DAYS[it.day - 1].date}
                    </b>{" "}
                    · Present for {SESSIONS.filter((_, i) => it.sessions[i]).join(", ")} only
                  </span>
                  <button type="button" onClick={() => setJudge(it)} aria-label={`Judge this day: ${it.worker.name}, ${DAYS[it.day - 1].date}`} className={outlineButton}>
                    Judge This Day
                  </button>
                </li>
              ))}
            </ul>
          </Alert>
        )}

        <div>
          <StatStrip>
            <Stat label="Workers" value={st.workers} />
            <Stat label="Days marked" value={`${st.daysMarked} of ${days.length}`} />
            <Stat label="Present days" value={st.present} />
            <Stat label="Outside the rule" value={st.outside} tone={st.outside ? "error" : undefined} />
            <Stat label="Your changes" value={st.edits} />
            <Stat label="Payable" value={money(st.payable)} />
          </StatStrip>
        </div>

        <section aria-label="Register" className="mt-2">
          <FolderTabs tabs={tabs} active={tab} onChange={setTab} idPrefix="reg" />
          <div id="reg-panel" role="tabpanel" aria-labelledby={`reg-tab-${tab}`} className="rounded-b-xl rounded-tr-xl border border-border bg-card px-6 py-5">
            {tab === "grid" ? <Grid reg={reg} store={store} period={period} onEdit={setCell} onJudge={setJudge} onWorker={setWorker} locked={locked} /> : <ChangeLog reg={reg} store={store} />}
          </div>
        </section>
        {cell && <EditDialog cell={cell} onClose={() => setCell(null)} onSaved={setToast} />}
        {judge && <JudgeDialog item={judge} onClose={() => setJudge(null)} onSaved={setToast} />}
        {worker && <WorkerDialog reg={reg} worker={worker} onClose={() => setWorker(null)} onSaved={setToast} />}
      </SupervisorLayout>
      <Toast text={toast} onClose={closeToast} />
    </AppShell>
  );
}
