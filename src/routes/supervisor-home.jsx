// Proximity supervisor home: greeting, today's check-in, an overview where every number opens its list, and quick actions.
import { useCallback, useState } from "react";
import { ClipboardList, Zap } from "lucide-react";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { PageHead, SupervisorLayout, Toast } from "@/components/supervisor-ui";
import { ActionLink, CheckInCard, LandingSection, MetricCard, QuickActionCard } from "@/components/supervisor-kit";
import { PERIOD, PERIODS, SUPERVISOR, SUP_REGISTERS, TODAY, absentOn, amountUpTo, money, readyAll, statusOf, useSupervisorStore, waitingAll } from "@/lib/supervisor-data";

const sinceYesterday = (d, fmt = (n) => n) => (d ? `${d > 0 ? "+" : "-"}${fmt(Math.abs(d))} since yesterday` : "No change since yesterday");

export default function SupervisorHome() {
  const store = useSupervisorStore();
  const [toast, setToast] = useState("");
  const closeToast = useCallback(() => setToast(""), []);
  const waiting = waitingAll(store);
  const newToday = waiting.filter((w) => w.day === TODAY).length;
  const ready = readyAll(store);
  const absent = absentOn(store, TODAY);
  const absentDelta = absent - absentOn(store, TODAY - 1);
  const amount = amountUpTo(store, PERIOD, TODAY);
  const amountDelta = amount - amountUpTo(store, PERIOD, TODAY - 1);
  // Approved registers of the latest period that has any.
  const approvedPeriod = [...PERIODS].reverse().find((p) => SUP_REGISTERS.some((r) => statusOf(store, r, p).state === "approved"));
  const approvedCount = approvedPeriod ? SUP_REGISTERS.filter((r) => statusOf(store, r, approvedPeriod).state === "approved").length : 0;
  const registersWaiting = SUP_REGISTERS.filter((r) => waiting.some((w) => w.reg.id === r.id)).length;

  return (
    <AppShell>
      <SupervisorLayout>
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Attendance" }]} />
        <PageHead title={`Hello, ${SUPERVISOR.name}`} sub={`${SUPERVISOR.role} · ${SUPERVISOR.area}`} />

        <CheckInCard store={store} onDone={setToast} />

        <LandingSection icon={ClipboardList} title="Overview" id="overview-h">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Days waiting for a decision" value={waiting.length} delta={newToday} good="down" trend={sinceYesterday(newToday)} to="/supervisor/waiting" />
            <MetricCard label="Registers ready to approve" value={ready} delta={0} good="up" trend={sinceYesterday(0)} to="/supervisor/approve" />
            <MetricCard label="Workers absent today" value={absent} delta={absentDelta} good="down" trend={sinceYesterday(absentDelta)} to={`/supervisor/registers?period=${PERIOD.k}&absent=today`} />
            <MetricCard label="Amount to be paid this period" value={money(amount)} delta={amountDelta} trend={sinceYesterday(amountDelta, money)} to={`/supervisor/registers?period=${PERIOD.k}`} />
          </div>
        </LandingSection>

        <LandingSection icon={Zap} title="Quick Actions" id="actions-h">
          <div className="grid gap-4 md:grid-cols-2">
            <QuickActionCard title="Attendance Registers" description="Every register in your area, with each worker's days.">
              <ActionLink to="/supervisor/registers" label="View Registers" count={registersWaiting} />
              <ActionLink to="/supervisor/change-log" label="View Change Log" />
            </QuickActionCard>
            <QuickActionCard title="Register Approval" description="Approve registers once the billing period has ended.">
              <ActionLink to="/supervisor/approve" label="Approve Registers" count={ready} />
              <ActionLink to={`/supervisor/registers?status=Locked&period=${approvedPeriod?.k ?? 1}`} label="View Approved Registers" count={approvedCount} />
            </QuickActionCard>
          </div>
        </LandingSection>
      </SupervisorLayout>
      <Toast text={toast} onClose={closeToast} />
    </AppShell>
  );
}
