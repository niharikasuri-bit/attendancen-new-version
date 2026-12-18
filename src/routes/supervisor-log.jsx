// Every change and decision across the supervisor's registers.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { PageHead, SupervisorLayout } from "@/components/supervisor-ui";
import { EmptyState, MarkChip, field, stamp, td, th } from "@/components/supervisor-kit";
import { DAYS, SUPERVISOR, SUP_REGISTERS, TODAY, changesOf, regName, useSupervisorStore } from "@/lib/supervisor-data";

/** The change table, shared by this page and each register's own log. */
export function ChangeTable({ rows, showRegister }) {
  const regOf = (id) => SUP_REGISTERS.find((r) => r.id === id);
  const heads = ["Date & Time", ...(showRegister ? ["Register"] : []), "Worker", "Day", "From and to", "Reason", "Changed by"];
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[960px] border-collapse text-left">
        <caption className="sr-only">Change log</caption>
        <thead>
          <tr className="border-y border-border bg-muted">
            {heads.map((h) => (
              <th key={h} scope="col" className={th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.id} className="border-b border-border last:border-0">
              <td className={`${td} whitespace-nowrap text-[#505A5F]`}>{stamp(e.at)}</td>
              {showRegister && (
                <td className={td}>
                  <Link to={`/supervisor/registers/${encodeURIComponent(e.register)}`} className="font-medium text-primary underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                    {regName(regOf(e.register))}
                  </Link>
                </td>
              )}
              <td className={td}>{e.workerName}</td>
              <td className={`${td} whitespace-nowrap`}>{DAYS[e.day - 1].date}</td>
              <td className={td}>
                {e.kind === "worker" ? (
                  e.text
                ) : (
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <MarkChip value={e.from} /> to <MarkChip value={e.to} />
                  </span>
                )}
              </td>
              <td className={td}>
                {e.reason}
                {e.note && <span className="block text-xs text-[#505A5F]">{e.note}</span>}
              </td>
              <td className={td}>{e.by}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function SupervisorLog() {
  const store = useSupervisorStore();
  const [reg, setReg] = useState("");
  const [day, setDay] = useState("");
  const rows = useMemo(() => changesOf(store, reg || undefined).filter((e) => !day || e.day === Number(day)), [store, reg, day]);
  return (
    <AppShell>
      <SupervisorLayout>
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Attendance", to: "/supervisor" }, { label: "Change Log" }]} />
        <PageHead title="Change Log" sub={`Every change and decision on your registers, saved under ${SUPERVISOR.name}.`} />
        <div className="rounded-md bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.16)]">
          <div className="flex flex-wrap items-end gap-4">
            <div className="grid gap-1">
              <label htmlFor="log-reg" className="text-sm font-medium text-foreground">
                Register
              </label>
              <select id="log-reg" value={reg} onChange={(e) => setReg(e.target.value)} className={`${field} min-w-[260px]`}>
                <option value="">All registers</option>
                {SUP_REGISTERS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {regName(r)}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1">
              <label htmlFor="log-day" className="text-sm font-medium text-foreground">
                Date
              </label>
              <select id="log-day" value={day} onChange={(e) => setDay(e.target.value)} className={`${field} min-w-[200px]`}>
                <option value="">All dates</option>
                {DAYS.filter((d) => d.n <= TODAY).map((d) => (
                  <option key={d.n} value={d.n}>
                    {d.date} 2026
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-5">
            {rows.length ? (
              <ChangeTable rows={rows} showRegister />
            ) : (
              <EmptyState title="No changes yet" text={reg || day ? "Nothing matches these filters." : "Changes and decisions you make on a register show here."} />
            )}
          </div>
        </div>
      </SupervisorLayout>
    </AppShell>
  );
}
