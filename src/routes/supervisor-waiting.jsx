// Every day waiting for a decision, across all registers and periods, each with a Review button.
import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { PageHead, SupervisorLayout, Toast } from "@/components/supervisor-ui";
import { EmptyState, ReasonDialog, outlineButton, td, th } from "@/components/supervisor-kit";
import { DAYS, regName, useSupervisorStore, waitingAll } from "@/lib/supervisor-data";

export default function SupervisorWaiting() {
  const store = useSupervisorStore();
  const [item, setItem] = useState(null);
  const [toast, setToast] = useState("");
  const closeToast = useCallback(() => setToast(""), []);
  const rows = waitingAll(store).sort((a, b) => a.day - b.day);
  return (
    <AppShell>
      <SupervisorLayout>
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Attendance", to: "/supervisor" }, { label: "Days Waiting" }]} />
        <PageHead title="Days Waiting for a Decision" sub="A worker missed a session on these days. Accept or reject each one." />
        <div className="rounded-md bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.16)]">
          {rows.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left">
                <caption className="sr-only">Days waiting for a decision</caption>
                <thead>
                  <tr className="border-y border-border bg-muted">
                    {["Worker", "Register", "Day", "Period", "Missed", ""].map((h, i) => (
                      <th key={i} scope="col" className={th}>
                        {h || <span className="sr-only">Action</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((it) => (
                    <tr key={it.id} className="border-b border-border last:border-0">
                      <td className={`${td} font-medium`}>
                        {it.worker.name}
                        <span className="block text-xs font-normal text-[#505A5F]">{it.worker.role}</span>
                      </td>
                      <td className={td}>
                        <Link to={`/supervisor/registers/${encodeURIComponent(it.reg.id)}`} className="font-medium text-primary underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                          {regName(it.reg)}
                        </Link>
                      </td>
                      <td className={`${td} whitespace-nowrap`}>{DAYS[it.day - 1].date}</td>
                      <td className={td}>{it.period.label}</td>
                      <td className={td}>{it.sessions[0] ? "Session 2" : "Session 1"}</td>
                      <td className={`${td} text-right`}>
                        <button type="button" onClick={() => setItem(it)} aria-label={`Review ${it.worker.name}, ${DAYS[it.day - 1].date}`} className={outlineButton}>
                          Review
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No days waiting for a decision" text="Every missed session has been decided." />
          )}
        </div>
        {item && <ReasonDialog item={item} onClose={() => setItem(null)} onSaved={setToast} />}
      </SupervisorLayout>
      <Toast text={toast} onClose={closeToast} />
    </AppShell>
  );
}
