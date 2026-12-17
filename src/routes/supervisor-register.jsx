import { useCallback, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { CircleAlert, Pencil } from "lucide-react";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { RadioDot } from "@/components/flow-controls";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FolderTabs, MarkChip, Stat, StatStrip, Toast } from "@/components/supervisor-ui";
import { DAYS, EDIT_REASONS, SUP_REGISTERS, SUPERVISOR, TODAY, markOf, registerStats, supervisorActions, useSupervisorStore } from "@/lib/supervisor-data";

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

function Grid({ reg, store, onEdit }) {
  const [onlyAbsent, setOnlyAbsent] = useState(false);
  const rows = reg.workers
    .map((w) => ({ w, marks: DAYS.map((d) => ({ d, ...markOf(store, reg, w, d.n) })) }))
    .filter((r) => !onlyAbsent || r.marks.some((m) => m.value === "A"));
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#363636]">Select a day to change it. A change needs a reason.</p>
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
                </th>
                {marks.map(({ d, value, edited }) => (
                  <td key={d.n} className={`px-1 py-1.5 text-center ${d.n === TODAY ? "bg-[#FBEEE8]/50" : ""}`}>
                    {value ? (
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
                  {marks.filter((m) => m.value === "P").length} of {TODAY}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Pencil className="size-3" aria-hidden="true" /> Day changed by you. See the Change Log tab for the reason.
      </p>
    </div>
  );
}

function ChangeLog({ reg, store }) {
  const rows = (store.log ?? []).filter((e) => e.register === reg.id);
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
                <span className="inline-flex items-center gap-1.5">
                  <MarkChip value={e.from} /> to <MarkChip value={e.to} />
                </span>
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
  const [toast, setToast] = useState("");
  const closeToast = useCallback(() => setToast(""), []);
  const reg = SUP_REGISTERS.find((r) => r.id === registerId);
  if (!reg) return <Navigate to="/supervisor?tab=registers" replace />;
  const st = registerStats(store, reg);
  const changes = (store.log ?? []).filter((e) => e.register === reg.id).length;
  const tabs = [
    { id: "grid", label: "Attendance" },
    { id: "log", label: `Change Log (${changes})` },
  ];

  return (
    <AppShell>
      <main className="min-w-0 flex-1 bg-muted/40 px-6 pb-12 pt-4">
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Attendance", to: "/supervisor?tab=registers" }, { label: "View Register" }]} />
        <h1 className="mt-3 font-condensed text-3xl font-bold text-heading">
          {reg.boundary}, {reg.team}
        </h1>
        <div className="mt-2 flex flex-wrap gap-2">
          {[reg.id, reg.event, `Marked by ${reg.marker}`].map((t) => (
            <span key={t} className="rounded-xs bg-chip px-2 py-1 text-xs font-semibold text-heading">
              {t}
            </span>
          ))}
        </div>

        {!st.markedToday && (
          <div className="mt-4 flex items-center gap-3 rounded-lg border border-[#F3C1BB] bg-[#FFF4F4] px-5 py-3 text-sm text-[#363636]">
            <CircleAlert className="size-5 shrink-0 text-[#B91900]" aria-hidden="true" />
            {reg.marker} has not submitted today's attendance ({DAYS[TODAY - 1].date}) for this team yet.
          </div>
        )}

        <div className="mt-4">
          <StatStrip>
            <Stat label="Workers" value={reg.workers.length} />
            <Stat label="Days marked" value={`${st.daysMarked} of ${DAYS.length}`} />
            <Stat label="Marked today" value={st.markedToday ? `${st.markedToday} of ${reg.workers.length}` : "Not submitted"} tone={st.markedToday < reg.workers.length ? "error" : undefined} />
            <Stat label="Present days" value={st.present} />
            <Stat label="Absent days" value={st.absent} />
            <Stat label="Your changes" value={st.edits} />
          </StatStrip>
        </div>

        <section className="mt-4 rounded-lg border border-border bg-card p-4">
          <FolderTabs tabs={tabs} active={tab} onChange={setTab} idPrefix="reg" />
          <div id="reg-panel" role="tabpanel" aria-labelledby={`reg-tab-${tab}`} className="rounded-b-lg rounded-tr-lg border border-border p-4">
            {tab === "grid" ? <Grid reg={reg} store={store} onEdit={setCell} /> : <ChangeLog reg={reg} store={store} />}
          </div>
        </section>
        {cell && <EditDialog cell={cell} onClose={() => setCell(null)} onSaved={setToast} />}
      </main>
      <Toast text={toast} onClose={closeToast} />
    </AppShell>
  );
}
