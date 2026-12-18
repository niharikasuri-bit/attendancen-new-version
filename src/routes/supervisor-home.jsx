// Proximity supervisor home: greeting, today's check-in, an overview where every number opens its list, and quick actions.
import { useCallback, useState } from "react";
import { ClipboardList, Zap } from "lucide-react";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { PageHead, SupervisorLayout, Toast } from "@/components/supervisor-ui";
import { ActionLink, CheckInCard, LandingSection, MetricCard, QuickActionCard } from "@/components/supervisor-kit";
import { PERIOD, SUPERVISOR, SUP_REGISTERS, TODAY, absentOn, amountUpTo, money, readyAll, useSupervisorStore, waitingAll, waitingOf } from "@/lib/supervisor-data";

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
            <QuickActionCard title="View Registers" description="Every register in your area, with each worker's days.">
              <ActionLink to="/supervisor/registers" label="View all registers" count={registersWaiting} />
              <ActionLink to="/supervisor/change-log" label="View change log" />
            </QuickActionCard>
            <QuickActionCard title="Approval" description="Approve registers once the billing period has ended.">
              <ActionLink to="/supervisor/approve" label="Approve registers" count={ready} />
            </QuickActionCard>
          </div>
        </LandingSection>
      </SupervisorLayout>
      <Toast text={toast} onClose={closeToast} />
    </AppShell>
  );
}
