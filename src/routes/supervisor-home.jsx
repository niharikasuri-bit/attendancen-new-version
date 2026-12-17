import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronRight, CircleAlert } from "lucide-react";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Stat, StatStrip, SupervisorNav, Toast } from "@/components/supervisor-ui";
import { PERIOD, SUP_REGISTERS, SUPERVISOR, registerStats, statusOf, supervisorActions, useSupervisorStore } from "@/lib/supervisor-data";

// The proximity supervisor's work: the registers in their wards. Their own attendance is on /supervisor/me.
const primaryButton =
  "inline-flex h-10 min-w-[160px] items-center justify-center gap-2 rounded-sm bg-primary px-4 text-sm font-medium text-primary-foreground hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";
const outlineButton =
  "inline-flex h-10 min-w-[160px] items-center justify-center gap-2 rounded-sm border border-primary bg-white px-4 text-sm font-medium text-primary hover:bg-[#FBEEE8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const th = "px-4 py-3 text-xs font-bold text-heading";
const td = "px-4 py-3 text-sm text-foreground";

const STATUS = {
  review: { text: "In review", cls: "bg-chip text-heading" },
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
  const [dialog, setDialog] = useState(null); // approve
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
        Open a register to check or change it. When a register is right, tick it and approve it.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-muted-foreground" aria-live="polite">
          {chosen.length ? `${chosen.length} ${chosen.length === 1 ? "register" : "registers"} selected` : [`${open.length} ready to approve`, rows.some((x) => x.status.state === "approved") && `${rows.filter((x) => x.status.state === "approved").length} approved`, `${rows.filter((x) => !x.st.ready && x.status.state !== "approved").length} still being marked`].filter(Boolean).join(" · ")}
        </span>
        <div className="flex flex-wrap gap-3">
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
    </div>
  );
}

export default function SupervisorHome() {
  const store = useSupervisorStore();
  const [toast, setToast] = useState("");
  const closeToast = useCallback(() => setToast(""), []);
  const all = SUP_REGISTERS.map((r) => ({ r, st: registerStats(store, r) }));
  const workers = all.reduce((n, x) => n + x.st.workers, 0);
  const markedToday = all.reduce((n, x) => n + x.st.markedToday, 0);
  const absentToday = all.reduce((n, x) => n + x.st.absentToday, 0);
  const missing = all.filter((x) => !x.st.markedToday);

  return (
    <AppShell>
      <main className="min-w-0 flex-1 bg-muted/40 px-6 pb-12 pt-4">
        <SupervisorNav />
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Registers" }]} />
        <h1 className="mt-3 font-condensed text-3xl font-bold text-heading">Registers</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {SUPERVISOR.area} · {PERIOD.label}, {PERIOD.from} - {PERIOD.to}
        </p>

        <div className="mt-4 grid gap-4">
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
            </StatStrip>
          </div>

          <section className="rounded-lg border border-border bg-card p-4">
            <Registers store={store} onDone={setToast} />
          </section>
        </div>
      </main>
      <Toast text={toast} onClose={closeToast} />
    </AppShell>
  );
}
