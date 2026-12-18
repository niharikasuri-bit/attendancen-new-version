// Proximity supervisor home: greeting, today's check-in, an overview for one billing period, and quick actions.
import { useCallback, useState } from "react";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { PageHead, SupervisorLayout, Toast } from "@/components/supervisor-ui";
import { ActionLink, CheckInCard, MetricCard, PeriodSelect, QuickActionCard } from "@/components/supervisor-kit";
import illustration from "@/assets/attendance-illustration.png";
import { DAYS, PERIODS, PREVIOUS, SUPERVISOR, SUP_REGISTERS, TODAY, absentOn, money, registerStats, selectedPeriod, supervisorActions, useSupervisorStore } from "@/lib/supervisor-data";

function ApproveArt() {
  return (
    <svg viewBox="0 0 48 48" className="size-10" aria-hidden="true">
      <rect x="9" y="7" width="30" height="36" rx="3" fill="#fff" stroke="#C84C0E" strokeWidth="2" />
      <rect x="17" y="4" width="14" height="7" rx="2" fill="#C84C0E" />
      <path d="M15 20h18M15 26h12" stroke="#0B4B66" strokeWidth="2" strokeLinecap="round" />
      <circle cx="33" cy="34" r="8" fill="#00703C" />
      <path d="m29.5 34 2.5 2.5 4.5-5" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function SupervisorHome() {
  const store = useSupervisorStore();
  const [toast, setToast] = useState("");
  const closeToast = useCallback(() => setToast(""), []);
  const period = selectedPeriod(store);
  const stats = SUP_REGISTERS.map((r) => registerStats(store, r, period));
  const waiting = stats.reduce((n, s) => n + s.waiting, 0);
  const withWaiting = stats.filter((s) => s.waiting).length;
  const ready = stats.filter((s) => s.ready).length;
  const amount = stats.reduce((n, s) => n + s.payable, 0);
  const lastDay = period.state === "running" ? TODAY : period.days[period.days.length - 1];
  const absent = absentOn(store, lastDay);
  const prev = PREVIOUS[period.k];
  const prevName = PERIODS[period.k - 2]?.label;
  const trend = (now, before, fmt = (n) => n) => (prev ? { delta: now - before, compare: `${fmt(Math.abs(now - before))} from ${prevName}` } : {});

  return (
    <AppShell>
      <SupervisorLayout>
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Attendance" }]} />
        <PageHead title={`Hello, ${SUPERVISOR.name}`} sub={`${SUPERVISOR.role} · ${SUPERVISOR.area}`} />

        <CheckInCard store={store} onDone={setToast} />

        <section aria-labelledby="overview-h" className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="overview-h" className="text-2xl font-bold leading-[1.14] text-heading">
              Overview
            </h2>
            <PeriodSelect value={period.k} onChange={supervisorActions.setPeriod} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Days waiting for a decision" value={waiting} good="down" to="/supervisor/registers?status=Has days waiting" {...trend(waiting, prev?.waiting)} />
            <MetricCard label="Registers ready to approve" value={ready} good="up" to="/supervisor/approve" {...trend(ready, prev?.ready)} />
            <MetricCard
              label={period.state === "running" ? "Workers absent today" : `Workers absent on ${DAYS[lastDay - 1].date}`}
              value={absent}
              good="down"
              {...trend(absent, prev?.absent)}
            />
            <MetricCard label="Amount to be paid this period" value={money(amount)} {...trend(amount, prev?.amount, money)} />
          </div>
        </section>

        <section aria-labelledby="actions-h" className="grid gap-4">
          <h2 id="actions-h" className="text-2xl font-bold leading-[1.14] text-heading">
            Quick Actions
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <QuickActionCard
              art={<img src={illustration} alt="" className="size-12 object-contain" width={1024} height={1024} />}
              title="View Registers"
              description="Every register in your area, with each worker's days."
            >
              <ActionLink to="/supervisor/registers" label="View all registers" count={withWaiting} />
              <ActionLink to="/supervisor/change-log" label="View change log" />
            </QuickActionCard>
            <QuickActionCard art={<ApproveArt />} title="Approval" description="Approve registers once the billing period has ended.">
              <ActionLink to="/supervisor/approve" label="Approve registers" count={ready} />
            </QuickActionCard>
          </div>
        </section>
      </SupervisorLayout>
      <Toast text={toast} onClose={closeToast} />
    </AppShell>
  );
}
