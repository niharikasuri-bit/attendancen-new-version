import { useCallback, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { CircleAlert, CircleCheck, Download, Pencil, Undo2, UserCog } from "lucide-react";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { RadioDot } from "@/components/flow-controls";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FolderTabs, MarkChip, Stat, StatStrip, Toast } from "@/components/supervisor-ui";
import { DAYS, EDIT_REASONS, PERIOD, SUP_REGISTERS, SUPERVISOR, TODAY, WORKER_REASONS, markOf, registerStats, statusOf, supervisorActions, useSupervisorStore, workersOf } from "@/lib/supervisor-data";
import { downloadSimpleSheet } from "@/lib/templates";

const th = "px-3 py-3 text-xs font-bold text-heading";
const td = "px-3 py-2.5 text-sm text-foreground";
const primaryButton =
  "inline-flex h-10 items-center justify-center rounded-sm bg-primary px-4 text-sm font-medium text-primary-foreground hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const outlineButton =
  "inline-flex h-10 items-center justify-center rounded-sm border border-primary bg-white px-4 text-sm font-medium text-primary hover:bg-[#FBEEE8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const label = (v) => (v === "P" ? "Present" : "Absent");
const stamp = (iso) =>
  new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });

/** Change one worker's day. A reason is required; it goes to the change log and the Audit Log. */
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
        <DialogTitle className="font-condensed text-2xl font-bold text-heading">Change Attendance</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {cell.worker.name}, {DAYS[cell.day - 1].date} 2026. Marked {label(cell.value)}
          {cell.edited ? " after an earlier change" : ` by ${cell.reg.marker}`}.
        </DialogDescription>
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
        <DialogTitle className="font-condensed text-2xl font-bold text-heading">Change Worker</DialogTitle>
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
              {DAYS.filter((d) => d.n > firstDay).map((d) => (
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

/** Send registers back to their team supervisors. A comment is required. Shared with the registers list. */
export function ReturnDialog({ regs, onClose, onSaved }) {
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const one = regs.length === 1;
  const save = (e) => {
    e.preventDefault();
    if (!comment.trim()) return setError("Enter a comment so the team supervisor knows what to fix.");
    supervisorActions.returnRegisters(regs, comment.trim());
    onSaved(one ? `${regs[0].boundary}, ${regs[0].team} returned to ${regs[0].marker}.` : `${regs.length} registers returned.`);
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle className="font-condensed text-2xl font-bold text-heading">{one ? "Return Register" : "Return Registers"}</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {one ? `${regs[0].boundary}, ${regs[0].team} goes back to ${regs[0].marker}` : `${regs.length} registers go back to their team supervisors`}, {one ? "who can mark it again." : "who can mark them again."}
        </DialogDescription>
        <form onSubmit={save} className="mt-2 grid gap-4">
          <div>
            <label htmlFor="return-comment" className="text-sm font-medium text-foreground">
              What needs to be fixed? <span className="text-[#B91900]">*</span>
            </label>
            <textarea
              id="return-comment"
              rows={3}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                setError("");
              }}
              className="mt-1 w-full rounded-md border border-[#505A5F] px-3 py-2 text-sm"
            />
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
              {one ? "Return Register" : "Return Registers"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Grid({ reg, store, onEdit, onWorker, locked }) {
  const [onlyAbsent, setOnlyAbsent] = useState(false);
  const rows = workersOf(store, reg)
    .map((w) => ({ w, marks: DAYS.map((d) => ({ d, ...markOf(store, reg, w, d.n) })) }))
    .filter((r) => !onlyAbsent || r.marks.some((m) => m.value === "A"));
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#363636]">
          {locked ? "This register is approved. Attendance and workers can no longer be changed." : "Select a day to change it. Use Change Worker to move, replace or de-enroll a worker. Every change needs a reason."}
        </p>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <input type="checkbox" checked={onlyAbsent} onChange={(e) => setOnlyAbsent(e.target.checked)} className="size-4 accent-[#C84C0E]" />
          Show only workers with an absence
        </label>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-left">
          <caption className="sr-only">Attendance by worker and day. Select a marked day to change it.</caption>
          <thead>
            <tr className="bg-muted">
              <th scope="col" className={th}>Worker</th>
              {DAYS.map((d) => (
                <th key={d.n} scope="col" className={`${th} text-center ${d.n === TODAY ? "bg-[#FBEEE8]" : ""}`}>
                  {d.date}
                  {d.n === TODAY && <span className="block text-[11px] font-semibold text-primary">Today</span>}
                </th>
              ))}
              <th scope="col" className={`${th} text-right`}>Days present</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={DAYS.length + 2} className="px-4 py-8 text-center text-sm text-muted-foreground">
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
                  {!locked && w.until == null && (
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
                    ) : value && locked ? (
                      <span className={`inline-flex h-7 w-[76px] items-center justify-center rounded-sm text-xs font-semibold ${value === "P" ? "bg-[#F1FFF8] text-[#00703C]" : "bg-[#FFF4F4] text-[#B91900]"}`}>{label(value)}</span>
                    ) : value ? (
                      <button
                        type="button"
                        onClick={() => onEdit({ reg, worker: w, day: d.n, value, edited })}
                        aria-label={`${w.name}, ${d.date}: ${label(value)}${edited ? ", changed" : ""}. Change`}
                        className={`group inline-flex h-7 w-[76px] items-center justify-center gap-1 rounded-sm text-xs font-semibold hover:ring-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${
                          value === "P" ? "bg-[#F1FFF8] text-[#00703C] hover:ring-[#00703C]" : "bg-[#FFF4F4] text-[#B91900] hover:ring-[#B91900]"
                        }`}
                      >
                        {label(value)}
                        <Pencil className={`size-3 ${edited ? "" : "hidden group-hover:inline group-focus-visible:inline"}`} aria-hidden="true" />
                      </button>
                    ) : (
                      <span className="text-xs text-muted-foreground">{d.n > TODAY ? "" : "Not marked"}</span>
                    )}
                  </td>
                ))}
                <td className={`${td} text-right tabular-nums`}>
                  {marks.filter((m) => m.value === "P").length} of {marks.filter((m) => !m.off && m.d.n <= TODAY).length}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Pencil className="size-3" aria-hidden="true" /> Day changed by you. See the Change Log tab for the reason. A dash means the worker was not on this register that day.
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
          <tr className="bg-muted">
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
  const store = useSupervisorStore();
  const [tab, setTab] = useState("grid");
  const [cell, setCell] = useState(null);
  const [worker, setWorker] = useState(null);
  const [returning, setReturning] = useState(false);
  const [toast, setToast] = useState("");
  const closeToast = useCallback(() => setToast(""), []);
  const reg = SUP_REGISTERS.find((r) => r.id === registerId);
  if (!reg) return <Navigate to="/supervisor?tab=registers" replace />;
  const st = registerStats(store, reg);
  const status = statusOf(store, reg);
  const locked = status.state === "approved";
  const download = () => {
    const ws = workersOf(store, reg);
    const rows = ws.map((w) => [w.name, w.role, ...DAYS.map((d) => { const m = markOf(store, reg, w, d.n); return m.off ? "Not on register" : m.value ? label(m.value) : ""; }), w.notes.join("; ")]);
    downloadSimpleSheet(`${reg.boundary}_${reg.team.replace(" ", "")}_${PERIOD.label.replace(" ", "")}.xlsx`, "Attendance", ["Worker", "Role", ...DAYS.map((d) => d.date), "Changes"], rows, {
      action: "Register Downloaded",
      register: reg.id,
      details: `${reg.boundary}, ${reg.team} downloaded for ${PERIOD.label}.`,
      user: SUPERVISOR.name,
      role: SUPERVISOR.role,
    });
  };
  const changes = (store.log ?? []).filter((e) => e.register === reg.id).length + (store.roster ?? []).filter((c) => c.register === reg.id || c.to === reg.id).length;
  const tabs = [
    { id: "grid", label: "Attendance" },
    { id: "log", label: `Change Log (${changes})` },
  ];

  return (
    <AppShell>
      <main className="min-w-0 flex-1 bg-muted/40 px-6 pb-12 pt-4">
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Attendance", to: "/supervisor?tab=registers" }, { label: "View Register" }]} />
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <h1 className="font-condensed text-3xl font-bold text-heading">
            {reg.boundary}, {reg.team}
          </h1>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={download} className={`${outlineButton} gap-2`}>
              <Download className="size-4" aria-hidden="true" /> Download Register
            </button>
            {!locked && (
              <button type="button" onClick={() => setReturning(true)} className={`${outlineButton} gap-2`}>
                <Undo2 className="size-4" aria-hidden="true" /> Return Register
              </button>
            )}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {[reg.id, reg.event, `Marked by ${reg.marker}`].map((t) => (
            <span key={t} className="rounded-xs bg-chip px-2 py-1 text-xs font-semibold text-heading">
              {t}
            </span>
          ))}
        </div>

        {status.state === "approved" && (
          <div className="mt-4 flex items-center gap-3 rounded-lg border border-[#A8D5BC] bg-[#F1FFF8] px-5 py-3 text-sm text-[#363636]">
            <CircleCheck className="size-5 shrink-0 text-[#00703C]" aria-hidden="true" />
            Approved by {status.by} for {PERIOD.label}. Attendance and workers on this register can no longer be changed.
          </div>
        )}
        {status.state === "returned" && (
          <div className="mt-4 flex items-start gap-3 rounded-lg border border-[#F2D6A6] bg-[#FFF8E5] px-5 py-3 text-sm text-[#363636]">
            <Undo2 className="mt-0.5 size-5 shrink-0 text-[#7A4D00]" aria-hidden="true" />
            <span>
              Returned to {reg.marker}, who can mark this register again. Your comment: <b>{status.comment}</b>
            </span>
          </div>
        )}
        {!st.markedToday && (
          <div className="mt-4 flex items-center gap-3 rounded-lg border border-[#F3C1BB] bg-[#FFF4F4] px-5 py-3 text-sm text-[#363636]">
            <CircleAlert className="size-5 shrink-0 text-[#B91900]" aria-hidden="true" />
            {reg.marker} has not submitted today's attendance ({DAYS[TODAY - 1].date}) for this team yet.
          </div>
        )}

        <div className="mt-4">
          <StatStrip>
            <Stat label="Workers" value={st.workers} />
            <Stat label="Days marked" value={`${st.daysMarked} of ${DAYS.length}`} />
            <Stat label="Marked today" value={st.markedToday ? `${st.markedToday} of ${st.workers}` : "Not submitted"} tone={st.markedToday < st.workers ? "error" : undefined} />
            <Stat label="Present days" value={st.present} />
            <Stat label="Absent days" value={st.absent} />
            <Stat label="Your changes" value={st.edits} />
          </StatStrip>
        </div>

        <section className="mt-4 rounded-lg border border-border bg-card p-4">
          <FolderTabs tabs={tabs} active={tab} onChange={setTab} idPrefix="reg" />
          <div id="reg-panel" role="tabpanel" aria-labelledby={`reg-tab-${tab}`} className="rounded-b-lg rounded-tr-lg border border-border p-4">
            {tab === "grid" ? <Grid reg={reg} store={store} onEdit={setCell} onWorker={setWorker} locked={locked} /> : <ChangeLog reg={reg} store={store} />}
          </div>
        </section>
        {cell && <EditDialog cell={cell} onClose={() => setCell(null)} onSaved={setToast} />}
        {worker && <WorkerDialog reg={reg} worker={worker} onClose={() => setWorker(null)} onSaved={setToast} />}
        {returning && <ReturnDialog regs={[reg]} onClose={() => setReturning(false)} onSaved={setToast} />}
      </main>
      <Toast text={toast} onClose={closeToast} />
    </AppShell>
  );
}
