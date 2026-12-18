// Every register in the supervisor's area for the selected period, with filters.
import { useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { PageHead, SupervisorLayout } from "@/components/supervisor-ui";
import { EmptyState, PeriodSelect, StatusChip, field, td, th } from "@/components/supervisor-kit";
import { BOUNDARIES, EVENTS, SUPERVISOR, SUP_REGISTERS, absentToday, money, regName, registerStats, selectedPeriod, statusLabel, supervisorActions, useSupervisorStore } from "@/lib/supervisor-data";

const STATUSES = ["Has days waiting", "Ready", "In progress", "Locked"];

function Filter({ id, label, value, options, onChange }) {
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`${field} min-w-[200px]`}>
        <option value="">All</option>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </div>
  );
}

export default function SupervisorRegisters() {
  const store = useSupervisorStore();
  const period = selectedPeriod(store);
  const [params, setParams] = useSearchParams();
  const event = params.get("event") ?? "";
  const boundary = params.get("boundary") ?? "";
  const status = params.get("status") ?? "";
  const absent = params.get("absent") === "today";
  // Opened from a metric on the home page: show the period that metric counts.
  useEffect(() => {
    if (params.get("period")) supervisorActions.setPeriod(params.get("period"));
  }, [params]);
  const set = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };
  const rows = useMemo(
    () =>
      SUP_REGISTERS.map((r) => {
        const st = registerStats(store, r, period);
        return { r, st, status: statusLabel(st, period), absent: absentToday(store, r) };
      }).filter((x) => (!event || x.r.event === event) && (!boundary || x.r.boundary === boundary) && (!status || x.status === status) && (!absent || x.absent > 0)),
    [store, period, event, boundary, status, absent],
  );
  const filtered = event || boundary || status || absent;

  return (
    <AppShell>
      <SupervisorLayout>
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Attendance", to: "/supervisor" }, { label: "Registers" }]} />
        <PageHead title="Registers" sub={`Every register in ${SUPERVISOR.area}.`} />
        <div className="rounded-md bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.16)]">
          <PeriodSelect value={period.k} onChange={supervisorActions.setPeriod} id="list-period" />
          <div className="mt-5 flex flex-wrap items-end gap-4">
            <Filter id="f-event" label="Event" value={event} options={EVENTS} onChange={(v) => set("event", v)} />
            <Filter id="f-boundary" label="Boundary" value={boundary} options={BOUNDARIES} onChange={(v) => set("boundary", v)} />
            <Filter id="f-status" label="Status" value={status} options={period.state === "running" ? STATUSES.filter((s) => s !== "Ready") : STATUSES.filter((s) => s !== "In progress")} onChange={(v) => set("status", v)} />
            {filtered && (
              <button type="button" onClick={() => setParams({}, { replace: true })} className="h-10 text-base font-medium text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                Clear Filters
              </button>
            )}
          </div>
          <p className="mt-5 text-sm text-[#505A5F]" role="status">
            {rows.length} of {SUP_REGISTERS.length} registers{absent ? ", only those with workers absent today" : ""}
          </p>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left">
              <caption className="sr-only">Registers for {period.label}</caption>
              <thead>
                <tr className="border-y border-border bg-muted">
                  {["Register ID", "Register", "Event", "Marked by", "Workers", ...(absent ? ["Absent today"] : []), "Days waiting", "Amount", "Status"].map((h) => (
                    <th key={h} scope="col" className={`${th} ${["Workers", "Absent today", "Days waiting", "Amount"].includes(h) ? "text-right" : ""}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ r, st, status: s, absent: off }) => (
                  <tr key={r.id} className="border-b border-border last:border-0">
                    <td className={td}>
                      <Link to={`/supervisor/registers/${encodeURIComponent(r.id)}`} className="font-medium text-primary underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                        {r.id}
                      </Link>
                    </td>
                    <td className={td}>{regName(r)}</td>
                    <td className={td}>{r.event}</td>
                    <td className={td}>{r.marker}</td>
                    <td className={`${td} text-right tabular-nums`}>{st.workers}</td>
                    {absent && <td className={`${td} text-right font-bold tabular-nums text-[#B91900]`}>{off}</td>}
                    <td className={`${td} text-right tabular-nums ${st.waiting ? "font-bold text-[#7A4D00]" : ""}`}>{st.waiting}</td>
                    <td className={`${td} text-right tabular-nums`}>{money(st.payable)}</td>
                    <td className={td}>
                      <StatusChip status={s} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 &&
              (status === "Has days waiting" ? (
                <EmptyState title="No days waiting for a decision" text={`Every missed session in ${period.label} has been decided.`} />
              ) : status === "Ready" ? (
                <EmptyState title="No registers ready to approve" text="A register is ready once its period has ended and no days are waiting." />
              ) : (
                <EmptyState title="No registers match these filters" text="Change or clear the filters." />
              ))}
          </div>
        </div>
      </SupervisorLayout>
    </AppShell>
  );
}
