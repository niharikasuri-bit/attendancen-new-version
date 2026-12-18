// Approval journey: pick the period, tick registers, check the amount, confirm, send for payment.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, CircleCheck, Lock } from "lucide-react";
import { AppShell, Breadcrumb, FlowFooter } from "@/components/app-shell";
import { Checkbox } from "@/components/flow-controls";
import { Stepper } from "./customize-template";
import { PageHead, SupervisorLayout } from "@/components/supervisor-ui";
import { Choice, EmptyState, Popup, StatusChip, outlineButton, plural, primaryButton, td, th } from "@/components/supervisor-kit";
import { DAYS, PERIODS, SUP_REGISTERS, money, periodName, regName, registerStats, selectedPeriod, statusLabel, statusOf, supervisorActions, useSupervisorStore, waitingOf } from "@/lib/supervisor-data";
import { downloadSimpleSheet } from "@/lib/templates";

const STEPS = [
  { id: "period", label: "Billing Period" },
  { id: "registers", label: "Registers" },
  { id: "amount", label: "Amount" },
  { id: "confirm", label: "Confirm" },
  { id: "send", label: "Send for Payment" },
];
const approvable = (store, p) => p.state === "closed" && SUP_REGISTERS.some((r) => statusOf(store, r, p).state !== "approved");
const panel = "rounded-md bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.16)]";

export default function SupervisorApprove() {
  const navigate = useNavigate();
  const store = useSupervisorStore();
  const [step, setStep] = useState(0);
  const [pk, setPk] = useState(() => {
    const p = selectedPeriod(store);
    return approvable(store, p) ? p.k : PERIODS.find((x) => approvable(store, x))?.k ?? null;
  });
  const period = PERIODS.find((p) => p.k === pk);
  const [picked, setPicked] = useState([]);
  const [confirming, setConfirming] = useState(false);
  const [approved, setApproved] = useState([]);
  const [sent, setSent] = useState(null);

  const rows = period ? SUP_REGISTERS.map((r) => ({ r, st: registerStats(store, r, period) })) : [];
  const ready = rows.filter((x) => x.st.ready);
  const chosen = rows.filter((x) => picked.includes(x.r.id));
  const total = chosen.reduce((n, x) => n + x.st.payable, 0);
  const allOn = ready.length > 0 && ready.every((x) => picked.includes(x.r.id));
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const done = approved.length > 0;

  const approve = () => {
    const regs = chosen.map((x) => x.r);
    supervisorActions.approve(regs, period);
    setApproved(regs);
    setConfirming(false);
    setStep(4);
  };
  const send = () => {
    const file = `Payment_${period.label.replace(" ", "")}_${approved.length}_registers.xlsx`;
    downloadSimpleSheet(
      file,
      "Registers",
      ["Register ID", "Register", "Event", "Workers", "Present days", "Amount"],
      approved.map((r) => {
        const st = registerStats(store, r, period);
        return [r.id, regName(r), r.event, st.workers, st.present, st.payable];
      }),
    );
    supervisorActions.sendForPayment(approved, period);
    setSent(file);
  };

  const canNext = step === 0 ? !!period : step === 1 ? picked.length > 0 : true;
  const next = () => {
    if (step === 0) supervisorActions.setPeriod(pk);
    if (step === 3) return setConfirming(true);
    if (step === 4) return send();
    setStep((s) => s + 1);
  };

  if (sent)
    return (
      <AppShell>
        <SupervisorLayout>
          <div className={`${panel} mt-6 grid justify-items-center gap-3 py-12 text-center`}>
            <CircleCheck className="size-16 text-[#00703C]" aria-hidden="true" />
            <h1 className="font-condensed text-[32px] font-bold leading-[1.14] text-heading">{plural(approved.length, "Register")} Sent for Payment</h1>
            <p className="max-w-xl text-base text-[#363636]">
              {period.label} is approved and locked for {approved.map(regName).join(", ")}. The file {sent} has been downloaded.
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-3">
              <Link to="/supervisor/registers" className={outlineButton}>
                View Registers
              </Link>
              <Link to="/supervisor" className={primaryButton}>
                Back to Home
              </Link>
            </div>
          </div>
        </SupervisorLayout>
      </AppShell>
    );

  return (
    <AppShell>
      <SupervisorLayout>
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Attendance", to: "/supervisor" }, { label: "Approve Registers" }]} />
        <div>
          <PageHead title="Approve Registers" sub="Approve the registers of a billing period that has ended, then send them for payment." />
          <Stepper steps={STEPS} current={step} onSelect={(i) => !done && setStep(i)} />
        </div>

        {step === 0 && (
          <section className={panel} aria-labelledby="s0">
            <h2 id="s0" className="text-2xl font-bold leading-[1.14] text-heading">
              Which billing period do you want to approve?
            </h2>
            <fieldset className="mt-5 grid gap-3">
              <legend className="sr-only">Billing period</legend>
              {PERIODS.map((p) => {
                const open = approvable(store, p);
                const why = p.state === "running" ? `Still running. It ends on ${p.to}.` : "Already approved and locked.";
                return open ? (
                  <Choice key={p.k} name="period" value={p.k} current={pk} onPick={setPk} title={periodName(p)} text="Ended. Registers can be approved." />
                ) : (
                  <div key={p.k} className="flex items-start gap-2 rounded-md border border-border bg-[#FAFAFA] px-3 py-2.5 text-sm">
                    <Lock className="mt-0.5 size-4 text-[#505A5F]" aria-hidden="true" />
                    <span>
                      <span className="block font-medium text-[#505A5F]">{periodName(p)}</span>
                      <span className="block text-[#505A5F]">{why}</span>
                    </span>
                  </div>
                );
              })}
            </fieldset>
          </section>
        )}

        {step === 1 && period && (
          <section className={panel} aria-labelledby="s1">
            <h2 id="s1" className="text-2xl font-bold leading-[1.14] text-heading">
              Which registers do you want to approve?
            </h2>
            <p className="mt-1 text-base text-[#505A5F]">Only registers with no days waiting can be ticked.</p>
            {ready.length === 0 && <EmptyState title="No registers ready to approve" text="Decide on the days waiting first. Each register below links to its days." />}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse text-left">
                <caption className="sr-only">Registers in {period.label}</caption>
                <thead>
                  <tr className="border-y border-border bg-muted">
                    <th scope="col" className={`${th} w-12`}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={allOn}
                        aria-label="Tick every ready register"
                        disabled={!ready.length}
                        onClick={() => setPicked(allOn ? [] : ready.map((x) => x.r.id))}
                        className="grid size-6 place-items-center rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40"
                      >
                        <Checkbox checked={allOn} />
                      </button>
                    </th>
                    {["Register", "Event", "Workers", "Status", "Why"].map((h) => (
                      <th key={h} scope="col" className={th}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ r, st }) => {
                    const first = st.waiting ? waitingOf(store, r, period)[0] : null;
                    return (
                      <tr key={r.id} className={`border-b border-border last:border-0 ${picked.includes(r.id) ? "bg-[#FFF8F5]" : ""}`}>
                        <td className={td}>
                          {st.ready ? (
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={picked.includes(r.id)}
                              aria-label={`Tick ${regName(r)}`}
                              onClick={() => toggle(r.id)}
                              className="grid size-6 place-items-center rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                            >
                              <Checkbox checked={picked.includes(r.id)} />
                            </button>
                          ) : null}
                        </td>
                        <td className={`${td} font-medium`}>{regName(r)}</td>
                        <td className={td}>{r.event}</td>
                        <td className={td}>{st.workers}</td>
                        <td className={td}>
                          <StatusChip status={statusLabel(st, period)} />
                        </td>
                        <td className={td}>
                          {st.approved ? (
                            <span className="text-[#505A5F]">Already approved</span>
                          ) : first ? (
                            <Link
                              to={`/supervisor/registers/${encodeURIComponent(r.id)}?worker=${first.worker.id}&day=${first.day}`}
                              className="font-medium text-primary underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                            >
                              {plural(st.waiting, "day")} waiting. Review {first.worker.name}, {DAYS[first.day - 1].date}
                            </Link>
                          ) : (
                            <span className="text-[#505A5F]">Ready</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {(step === 2 || step === 3 || step === 4) && period && (
          <section className={panel} aria-labelledby="s2">
            <h2 id="s2" className="text-2xl font-bold leading-[1.14] text-heading">
              {step === 2 ? "Check the amount to be paid" : step === 3 ? "Confirm approval" : `${plural(approved.length, "register")} approved`}
            </h2>
            <p className="mt-1 text-base text-[#505A5F]">
              {step === 2 && `${plural(chosen.length, "register")} in ${periodName(period)}.`}
              {step === 3 && "Approved registers lock. Days and workers can no longer change."}
              {step === 4 && "Send them for payment as one file."}
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left">
                <caption className="sr-only">Amount to be paid</caption>
                <thead>
                  <tr className="border-y border-border bg-muted">
                    {["Register", "Event", "Workers", "Present days", "Amount"].map((h) => (
                      <th key={h} scope="col" className={`${th} ${["Workers", "Present days", "Amount"].includes(h) ? "text-right" : ""}`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {chosen.map(({ r, st }) => (
                    <tr key={r.id} className="border-b border-border">
                      <td className={`${td} font-medium`}>
                        {regName(r)}
                        {step === 4 && <Lock className="ml-2 inline size-3.5 text-[#505A5F]" aria-label="Locked" />}
                      </td>
                      <td className={td}>{r.event}</td>
                      <td className={`${td} text-right tabular-nums`}>{st.workers}</td>
                      <td className={`${td} text-right tabular-nums`}>{st.present}</td>
                      <td className={`${td} text-right tabular-nums`}>{money(st.payable)}</td>
                    </tr>
                  ))}
                  <tr className="bg-[#FAFAFA]">
                    <th scope="row" colSpan={4} className={`${td} text-right font-bold`}>
                      Total
                    </th>
                    <td className={`${td} text-right text-lg font-bold tabular-nums text-heading`}>{money(total)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        )}

        {confirming && (
          <Popup title={`Approve ${plural(chosen.length, "Register")}?`} description={`${periodName(period)} · ${money(total)}`} onClose={() => setConfirming(false)} size="max-w-md">
            <p className="flex items-start gap-2 text-base text-[#363636]">
              <Lock className="mt-1 size-4 shrink-0" aria-hidden="true" /> Approved registers lock. Days and workers can no longer change.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setConfirming(false)} className={outlineButton}>
                Cancel
              </button>
              <button type="button" onClick={approve} className={primaryButton}>
                Approve
              </button>
            </div>
          </Popup>
        )}
      </SupervisorLayout>
      <FlowFooter>
        {step > 0 && !done ? (
          <button type="button" onClick={() => setStep((s) => s - 1)} className={outlineButton}>
            <ChevronLeft className="size-4" aria-hidden="true" /> Back
          </button>
        ) : (
          <button type="button" onClick={() => navigate("/supervisor")} className={outlineButton}>
            <ChevronLeft className="size-4" aria-hidden="true" /> {done ? "Home" : "Back"}
          </button>
        )}
        <button type="button" disabled={!canNext} onClick={next} className={primaryButton}>
          {step === 3 ? "Approve Registers" : step === 4 ? "Send for Payment" : "Next"}
        </button>
      </FlowFooter>
    </AppShell>
  );
}
