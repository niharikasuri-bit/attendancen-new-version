// One register: each worker's days as a grid, missed sessions to decide, edits, and the register's own log.
import { useCallback, useState } from "react";
import { Navigate, useParams, useSearchParams } from "react-router-dom";
import { Download, Lock, Pencil, UserCog } from "lucide-react";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { FolderTabs, PageHead, Stat, StatStrip, SupervisorLayout, Toast } from "@/components/supervisor-ui";
import { BeforeAfter, Choice, EditDayDialog, PeriodSelect, Popup, ReasonDialog, StatusChip, field, outlineButton, plural, primaryButton, td, th } from "@/components/supervisor-kit";
import { ChangeTable } from "./supervisor-log";
import { DAYS, PERIOD, SUP_REGISTERS, TODAY, WORKER_REASONS, changesOf, daysOf, markLabel, markOf, money, rateOf, regName, registerStats, selectedPeriod, statusLabel, statusOf, supervisorActions, useSupervisorStore, waitingOf, workersOf } from "@/lib/supervisor-data";
import { downloadSimpleSheet } from "@/lib/templates";

const WORKER_CHANGES = [
  { id: "move", title: "Move", text: "To another register" },
  { id: "replace", title: "Replace", text: "With a new worker" },
  { id: "deenrol", title: "Remove", text: "From this register" },
];

/** Move, replace or remove one worker from a day. Days before that day stay with the worker who worked them. */
function WorkerDialog({ reg, worker, onClose, onSaved }) {
  const [type, setType] = useState("move");
  const [to, setTo] = useState("");
  const [newName, setNewName] = useState("");
  const [from, setFrom] = useState(TODAY);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const target = SUP_REGISTERS.find((r) => r.id === to);
  const save = (e) => {
    e.preventDefault();
    if (type === "move" && !to) return setError("Select the register to move this worker to.");
    if (type === "replace" && !newName.trim()) return setError("Enter the new worker's name.");
    if (!reason) return setError("Select a reason.");
    if (reason === "Other" && !note.trim()) return setError("Describe the reason in the note.");
    supervisorActions.changeWorker({ reg, worker, type, from: Number(from), to, newName: newName.trim(), reason, note: note.trim() });
    onSaved(type === "move" ? `${worker.name} moved to ${regName(target)}.` : type === "replace" ? `${worker.name} replaced by ${newName.trim()}.` : `${worker.name} removed.`);
    onClose();
  };
  const after =
    type === "move" ? (target ? `${worker.name} on ${regName(target)}` : "Pick a register") : type === "replace" ? `${newName.trim() || "New worker"} on ${regName(reg)}` : `${worker.name} not on any register`;
  return (
    <Popup title="Change Worker" description={`${worker.name} · ${worker.role} · ${regName(reg)}`} onClose={onClose}>
      <form onSubmit={save} className="grid gap-4" noValidate>
        <fieldset>
          <legend className="text-sm font-medium text-foreground">What do you want to do?</legend>
          <div className="mt-2 flex gap-3">
            {WORKER_CHANGES.map((c) => (
              <Choice key={c.id} name="change" value={c.id} current={type} onPick={(v) => (setType(v), setError(""))} title={c.title} text={c.text} />
            ))}
          </div>
        </fieldset>
        {type === "move" && (
          <div>
            <label htmlFor="move-to" className="text-sm font-medium text-foreground">
              Move to <span className="text-[#B91900]">*</span>
            </label>
            <select id="move-to" value={to} onChange={(e) => (setTo(e.target.value), setError(""))} className={`mt-1 ${field}`}>
              <option value="">Select a register</option>
              {SUP_REGISTERS.filter((r) => r.id !== reg.id).map((r) => (
                <option key={r.id} value={r.id}>
                  {regName(r)}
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
            <input id="new-name" value={newName} onChange={(e) => (setNewName(e.target.value), setError(""))} className={`mt-1 ${field}`} />
          </div>
        )}
        <div>
          <label htmlFor="from-day" className="text-sm font-medium text-foreground">
            From <span className="text-[#B91900]">*</span>
          </label>
          <select id="from-day" value={from} onChange={(e) => setFrom(Number(e.target.value))} className={`mt-1 ${field}`}>
            {daysOf(PERIOD)
              .filter((d) => d.n > (worker.from ?? 1))
              .map((d) => (
                <option key={d.n} value={d.n}>
                  {d.date} 2026{d.n === TODAY ? " (today)" : ""}
                </option>
              ))}
          </select>
          <p className="mt-1 text-xs text-[#505A5F]">Days before this stay with {worker.name}.</p>
        </div>
        <BeforeAfter before={`${worker.name} on ${regName(reg)}`} after={after} />
        <div>
          <label htmlFor="worker-reason" className="text-sm font-medium text-foreground">
            Reason <span className="text-[#B91900]">*</span>
          </label>
          <select id="worker-reason" value={reason} onChange={(e) => (setReason(e.target.value), setError(""))} className={`mt-1 ${field}`}>
            <option value="">Select a reason</option>
            {WORKER_REASONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="worker-note" className="text-sm font-medium text-foreground">
            Note {reason === "Other" ? <span className="text-[#B91900]">*</span> : <span className="font-normal text-[#505A5F]">(optional)</span>}
          </label>
          <textarea id="worker-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-md border border-[#505A5F] px-3 py-2 text-sm" />
        </div>
        {error && (
          <p role="alert" className="text-sm font-medium text-[#B91900]">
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
    </Popup>
  );
}

const CELL = {
  P: "bg-[#F1FFF8] text-[#00703C] hover:ring-[#00703C]",
  A: "bg-[#FFF4F4] text-[#B91900] hover:ring-[#B91900]",
  O: "border-2 border-[#9E5F00] bg-[#FFF9F0] text-[#7A4D00] hover:ring-[#9E5F00]",
};

function Grid({ reg, store, period, locked, onCell, onWorker }) {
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
        <p className="text-base text-[#363636]">{locked ? "Approved and locked. Select a day to see it." : "Select a day to see it or edit it."}</p>
        <label className="flex cursor-pointer items-center gap-2 text-base text-foreground">
          <input type="checkbox" checked={onlyAbsent} onChange={(e) => setOnlyAbsent(e.target.checked)} className="size-4 accent-[#C84C0E]" />
          Show only workers with an absence
        </label>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] border-collapse text-left">
          <caption className="sr-only">Attendance by worker and day</caption>
          <thead>
            <tr className="border-y border-border bg-muted">
              <th scope="col" className={th}>
                Worker
              </th>
              {days.map((d) => (
                <th key={d.n} scope="col" className={`${th} text-center ${d.n === TODAY ? "bg-[#FBEEE8]" : ""}`}>
                  {d.date}
                  {d.n === TODAY && <span className="block text-[11px] font-semibold text-primary">Today</span>}
                </th>
              ))}
              <th scope="col" className={`${th} text-right`}>
                Days
              </th>
              <th scope="col" className={`${th} text-right`}>
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={days.length + 3} className="px-4 py-8 text-center text-base text-[#505A5F]">
                  No worker on this register has an absence.
                </td>
              </tr>
            )}
            {rows.map(({ w, marks }) => (
              <tr key={w.id} className="border-b border-border last:border-0">
                <th scope="row" className={`${td} font-medium`}>
                  {w.name}
                  <span className="block text-xs font-normal text-[#505A5F]">{w.role}</span>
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
                      <span className="text-xs text-[#505A5F]">
                        <span aria-hidden="true">–</span>
                        <span className="sr-only">Not on this register</span>
                      </span>
                    ) : value ? (
                      <button
                        type="button"
                        onClick={() => onCell({ reg, worker: w, day: d.n, value, edited, readOnly: locked })}
                        aria-label={`${w.name}, ${d.date}: ${markLabel(value)}${edited ? ", edited" : ""}`}
                        title={markLabel(value)}
                        className={`group inline-flex h-8 w-10 items-center justify-center gap-0.5 rounded-sm text-sm font-bold hover:ring-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${CELL[value]}`}
                      >
                        <span aria-hidden="true">{value === "O" ? "M" : value}</span>
                        {edited && <Pencil className="size-3" aria-hidden="true" />}
                      </button>
                    ) : (
                      <span className="text-xs text-[#505A5F]">{d.n > TODAY ? "" : "Not marked"}</span>
                    )}
                  </td>
                ))}
                <td className={`${td} text-right tabular-nums`}>{marks.filter((m) => m.value === "P").length}</td>
                <td className={`${td} text-right tabular-nums`}>{money(marks.filter((m) => m.value === "P").length * rateOf(w.role))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#505A5F]">
        <span>
          <b className="text-[#00703C]">P</b> Present
        </span>
        <span>
          <b className="text-[#B91900]">A</b> Absent
        </span>
        <span>
          <b className="text-[#7A4D00]">M</b> Missed a session
        </span>
        <span className="inline-flex items-center gap-1">
          <Pencil className="size-3" aria-hidden="true" /> Edited
        </span>
      </p>
    </div>
  );
}

export default function SupervisorRegister() {
  const { registerId } = useParams();
  const [params] = useSearchParams();
  const store = useSupervisorStore();
  const period = selectedPeriod(store);
  const [tab, setTab] = useState("grid");
  const [cell, setCell] = useState(null);
  const [worker, setWorker] = useState(null);
  const reg = SUP_REGISTERS.find((r) => r.id === registerId);
  // Opened from the approval journey: go straight to the day to fix.
  const [decide, setDecide] = useState(() => {
    if (!reg || !params.get("worker")) return null;
    return waitingOf(store, reg, period).find((it) => it.worker.id === params.get("worker") && it.day === Number(params.get("day"))) ?? null;
  });
  const [toast, setToast] = useState("");
  const closeToast = useCallback(() => setToast(""), []);
  if (!reg) return <Navigate to="/supervisor/registers" replace />;
  const st = registerStats(store, reg, period);
  const status = statusOf(store, reg, period);
  const locked = status.state === "approved";
  const waiting = waitingOf(store, reg, period);
  const days = daysOf(period);
  const changes = changesOf(store, reg.id);
  const openCell = (c) => (c.value === "O" && !c.readOnly ? setDecide(waiting.find((it) => it.worker.id === c.worker.id && it.day === c.day)) : setCell(c));
  const download = () => {
    const rows = workersOf(store, reg).map((w) => [w.name, w.role, ...days.map((d) => (markOf(store, reg, w, d.n).off ? "Not on register" : markLabel(markOf(store, reg, w, d.n).value)))]);
    downloadSimpleSheet(`${reg.boundary}_${reg.team.replace(" ", "")}_${period.label.replace(" ", "")}.xlsx`, "Attendance", ["Worker", "Role", ...days.map((d) => d.date)], rows, {
      action: "Register Downloaded",
      register: reg.id,
      details: `${regName(reg)} downloaded for ${period.label}.`,
      user: "Musa Danladi",
      role: "Proximity Supervisor",
    });
  };

  return (
    <AppShell>
      <SupervisorLayout>
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Attendance", to: "/supervisor" }, { label: "Registers", to: "/supervisor/registers" }, { label: regName(reg) }]} />
        <PageHead
          title={regName(reg)}
          sub={`${reg.id} · ${reg.event} · Marked by ${reg.marker}`}
          actions={
            <button type="button" onClick={download} className={outlineButton}>
              <Download className="size-5" aria-hidden="true" /> Download Register
            </button>
          }
        />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <PeriodSelect value={period.k} onChange={supervisorActions.setPeriod} id="reg-period" />
          <StatusChip status={statusLabel(st, period)} />
        </div>

        {locked && (
          <p className="flex items-center gap-2 rounded-md border border-border bg-white px-5 py-3 text-base text-[#363636]">
            <Lock className="size-4" aria-hidden="true" /> Approved by {status.by}. Days and workers can no longer change.
          </p>
        )}

        {waiting.length > 0 && (
          <section aria-labelledby="waiting-h" className="rounded-md border border-l-[6px] border-[#9E5F00] bg-[#FFF9F0] px-6 py-4">
            <h2 id="waiting-h" className="text-base font-bold text-[#7A4D00]">
              {plural(waiting.length, "day")} waiting for a decision
            </h2>
            <ul className="mt-3 grid gap-2">
              {waiting.map((it) => (
                <li key={it.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-white px-4 py-2.5 text-base">
                  <span>
                    <b className="font-medium">{it.worker.name}</b>, {DAYS[it.day - 1].date} · missed {it.sessions[0] ? "Session 2" : "Session 1"}
                  </span>
                  <button type="button" onClick={() => setDecide(it)} aria-label={`Review ${it.worker.name}, ${DAYS[it.day - 1].date}`} className={outlineButton}>
                    Review
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div>
          <StatStrip>
            <Stat label="Workers" value={st.workers} />
            <Stat label="Present days" value={st.present} />
            <Stat label="Days waiting" value={st.waiting} tone={st.waiting ? "error" : undefined} />
            <Stat label="Changes" value={st.changes} />
            <Stat label="Amount" value={money(st.payable)} />
          </StatStrip>
        </div>

        <section aria-label="Register">
          <FolderTabs
            tabs={[
              { id: "grid", label: "Attendance" },
              { id: "log", label: `Change Log (${changes.length})` },
            ]}
            active={tab}
            onChange={setTab}
            idPrefix="reg"
          />
          <div id="reg-panel" role="tabpanel" aria-labelledby={`reg-tab-${tab}`} className="rounded-b-xl rounded-tr-xl border border-border bg-card px-6 py-5">
            {tab === "grid" ? (
              <Grid reg={reg} store={store} period={period} locked={locked} onCell={openCell} onWorker={setWorker} />
            ) : changes.length ? (
              <ChangeTable rows={changes} />
            ) : (
              <p className="py-8 text-center text-base text-[#505A5F]">No changes yet.</p>
            )}
          </div>
        </section>
        {cell && <EditDayDialog cell={cell} onClose={() => setCell(null)} onSaved={setToast} />}
        {decide && <ReasonDialog item={decide} onClose={() => setDecide(null)} onSaved={setToast} />}
        {worker && <WorkerDialog reg={reg} worker={worker} onClose={() => setWorker(null)} onSaved={setToast} />}
      </SupervisorLayout>
      <Toast text={toast} onClose={closeToast} />
    </AppShell>
  );
}
