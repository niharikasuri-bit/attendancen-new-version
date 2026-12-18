// The proximity supervisor's own attendance, kept apart from the registers they look after.
// Their days are approved one level up, never by themselves.
import { useCallback, useState } from "react";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { PageHead, SupervisorLayout, Toast } from "@/components/supervisor-ui";
import { CheckInCard, td, th } from "@/components/supervisor-kit";
import { OWN_APPROVAL, PERIOD, PERIODS, SUPERVISOR, TODAY, ownDays, periodName, useSupervisorStore } from "@/lib/supervisor-data";

const approver = SUPERVISOR.reportsTo.split(",")[0];

export default function SupervisorMe() {
  const store = useSupervisorStore();
  const [toast, setToast] = useState("");
  const closeToast = useCallback(() => setToast(""), []);
  const days = ownDays(store).filter((d) => !d.future);
  return (
    <AppShell>
      <SupervisorLayout>
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Attendance", to: "/supervisor" }, { label: "My Attendance" }]} />
        <PageHead title="My Attendance" sub={`${periodName(PERIOD)} · Approved by ${approver}`} />
        <CheckInCard store={store} onDone={setToast} />
        <section aria-labelledby="days-h" className="rounded-md bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.16)]">
          <h2 id="days-h" className="text-xl font-bold leading-[1.14] text-heading">
            This period
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <caption className="sr-only">My days in this period so far</caption>
              <thead>
                <tr className="border-y border-border bg-muted">
                  {["Date", "Check-in", "Check-out", "Confirmed by", "Status"].map((h) => (
                    <th key={h} scope="col" className={th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {days.map((d) => (
                  <tr key={d.n} className="border-b border-border last:border-0">
                    <td className={`${td} font-medium`}>
                      {d.date}
                      {d.n === TODAY && <span className="ml-2 rounded-xs bg-chip px-1.5 py-0.5 text-[11px] font-semibold text-heading">Today</span>}
                    </td>
                    <td className={td}>{d.rec?.in ?? "–"}</td>
                    <td className={td}>{d.rec?.out ?? "–"}</td>
                    <td className={td}>{d.rec ? (d.rec.method.startsWith("PIN") ? "PIN" : "Face check") : "–"}</td>
                    <td className={td}>
                      {!d.rec ? (
                        <span className="text-[#505A5F]">Not checked in</span>
                      ) : !d.rec.out ? (
                        <span className="text-[#505A5F]">Checked in</span>
                      ) : (
                        <span className="rounded-xs bg-[#FFF9F0] px-2 py-0.5 text-xs font-semibold text-[#7A4D00]">Waiting for approval</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 className="mt-6 text-base font-bold text-heading">Earlier periods</h3>
          <ul className="mt-2 grid gap-2">
            {PERIODS.filter((p) => p.state === "closed").map((p) => {
              const ok = OWN_APPROVAL[p.k];
              return (
                <li key={p.k} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border px-4 py-3 text-base">
                  <span>
                    <b className="font-medium">{periodName(p)}</b> · {ownDays(store, p).filter((d) => d.rec).length} of {p.days.length} days present
                  </span>
                  <span className="rounded-xs bg-[#F1FFF8] px-2 py-0.5 text-xs font-semibold text-[#00703C]">
                    Approved by {ok.by} on {ok.at}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </SupervisorLayout>
      <Toast text={toast} onClose={closeToast} />
    </AppShell>
  );
}
