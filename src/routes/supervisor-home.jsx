import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { BellRing, CalendarClock, Check, ChevronRight, CircleCheck, ClipboardCheck, Clock, Hourglass, MapPin, ScanFace, UserX } from "lucide-react";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CheckDayDialog } from "@/components/check-day-dialog";
import { Stat, StatStrip, SupervisorLayout, Toast } from "@/components/supervisor-ui";
import { DAYS, PERIODS, SESSION, TODAY, SUP_REGISTERS, SUPERVISOR, issuesOf, registerStats, statusOf, supervisorActions, useSupervisorStore } from "@/lib/supervisor-data";

// The proximity supervisor's work (PRD: review mid-period, then approve per LGA per period).
// First what needs them, then the registers of a closed period that are clean and ready to approve,
// then the running period, which can be fixed but not approved until it closes.
// Their own attendance is a separate place in the side menu (/supervisor/me).
const primaryButton =
  "inline-flex h-10 min-w-[160px] items-center justify-center gap-2 rounded-md bg-primary px-6 text-base font-medium text-primary-foreground hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";
const outlineButton =
  "inline-flex h-10 min-w-[160px] items-center justify-center gap-2 rounded-md border border-primary bg-white px-6 text-base font-medium text-primary hover:bg-[#FBEEE8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const th = "px-4 py-3 text-sm font-bold text-heading";
const td = "px-4 py-3 text-sm text-foreground";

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

/**
 * Approve with the terms spelled out, as in the original prototype: what was reviewed, the evidence,
 * the edits, and that approval closes the period. The drawn signature is deprioritised in the PRD:
 * the record keeps the name and the time.
 */
function ApproveDialog({ rows, period, onClose, onSaved }) {
  const [agree, setAgree] = useState(false);
  const [comment, setComment] = useState("");
  const one = rows.length === 1;
  const days = rows.reduce((n, x) => n + x.st.present, 0);
  const people = rows.reduce((n, x) => n + x.st.attendees, 0);
  const checked = rows.reduce((n, x) => n + x.checked, 0);
  const edits = rows.reduce((n, x) => n + x.st.edits, 0);
  const regs = rows.map((x) => x.r);
  const terms = [
    <>
      I have reviewed <b>{days} present days</b> across <b>{people} workers</b> on {one ? "1 register" : `${rows.length} registers`} for {period.label}, {period.from} - {period.to}.
    </>,
    checked ? (
      <>
        I have checked the <b>{checked}</b> {checked === 1 ? "day" : "days"} the rule could not settle: face checks, short days and marks outside the area.
      </>
    ) : (
      <>No day on {one ? "this register" : "these registers"} was flagged for a second look.</>
    ),
    edits ? (
      <>
        I accept the <b>{edits}</b> {edits === 1 ? "change" : "changes"} made after marking, each with a logged reason.
      </>
    ) : (
      <>No day was changed after it was marked.</>
    ),
    <>I understand attendance and workers can no longer be changed for {period.label} once approved, and the days go to the bill.</>,
  ];
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogTitle className="text-2xl font-bold leading-[1.14] text-heading">{one ? `Approve ${regName(regs[0])}` : `Approve ${rows.length} Registers`}</DialogTitle>
        <DialogDescription className="text-sm text-[#363636]">Read what you are agreeing to. Tick to agree, then approve.</DialogDescription>
        <ol className="mt-1 grid list-decimal gap-1.5 pl-5 text-sm text-[#363636]">
          {terms.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ol>
        <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-md border border-border px-3 py-3 text-sm text-[#363636]">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-4 accent-[#C84C0E]" />
          <span>
            I am <b>{SUPERVISOR.name}, {SUPERVISOR.role.toLowerCase()}</b>, and I agree to all of the above.
            <span className="block text-xs text-muted-foreground">Your name and the time are kept on {one ? "this register" : "these registers"} and in the Audit Log.</span>
          </span>
        </label>
        <div className="mt-2">
          <label htmlFor="ap-comment" className="text-sm font-medium text-foreground">
            Comment <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <textarea id="ap-comment" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} className="mt-1 w-full rounded-md border border-[#505A5F] px-3 py-2 text-sm" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <button type="button" onClick={onClose} className={outlineButton}>
            Cancel
          </button>
          <button
            type="button"
            disabled={!agree}
            onClick={() => {
              supervisorActions.approve(regs, period, comment.trim());
              onSaved(one ? `${regName(regs[0])} approved for ${period.label}.` : `${rows.length} registers approved for ${period.label}.`);
              onClose();
            }}
            className={primaryButton}
          >
            Agree and Approve
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const regName = (r) => `${r.boundary}, ${r.team}`;
const regLink = (r, period) => `/supervisor/registers/${encodeURIComponent(r.id)}?period=${period.k}`;
const smallOutline =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-md border border-primary bg-white px-5 text-base font-medium text-primary hover:bg-[#FBEEE8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

const KIND = {
  missing: { Icon: Clock, cls: "bg-[#FFF4F4] text-[#B91900]" },
  face: { Icon: ScanFace, cls: "bg-[#FFF8E5] text-[#7A4D00]" },
  rule: { Icon: Hourglass, cls: "bg-[#FFF8E5] text-[#7A4D00]" },
  place: { Icon: MapPin, cls: "bg-[#FFF8E5] text-[#7A4D00]" },
  absent: { Icon: UserX, cls: "bg-chip text-heading" },
};
const TITLE = {
  missing: (it) => `${regName(it.reg)} has not submitted today's attendance`,
  face: (it) => `${it.worker.name}, ${DAYS[it.day - 1].date}: face check did not pass`,
  rule: (it) => `${it.worker.name}, ${DAYS[it.day - 1].date}: shorter than a full day`,
  place: (it) => `${it.worker.name}, ${DAYS[it.day - 1].date}: marked outside the area`,
  absent: (it) => `${it.worker.name} is absent today`,
};

/** Panel with a header like View Register's: icon, heading, one line of description. */
function Card({ id, icon: Icon, title, count, text, children, action }) {
  return (
    <section aria-labelledby={id} className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-6 pb-5 pt-6">
        <div className="min-w-0 flex-1">
          <h2 id={id} className="flex items-center gap-2 text-xl font-bold leading-[1.14] text-heading">
            {Icon && <Icon className="size-6 shrink-0 text-primary" aria-hidden="true" />}
            {title} {count != null && <span className="text-base font-normal tabular-nums text-muted-foreground">({count})</span>}
          </h2>
          {text && <p className="mt-2 text-base leading-[1.37] text-muted-foreground">{text}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Exceptions first: one row per thing, one clear action, gone once handled. */
function Attention({ items, onCheck, onDone }) {
  return (
    <Card id="attention-h" icon={BellRing} title="Needs Your Attention" count={items.length} text={items.length ? "A register can be approved once nothing on it is left here." : null}>
      {items.length === 0 ? (
        <p className="flex items-center gap-2 px-6 py-6 text-base text-[#363636]">
          <CircleCheck className="size-5 text-[#00703C]" aria-hidden="true" /> Nothing to check. Every day so far is marked and checked.
        </p>
      ) : (
        PERIODS.filter((p) => items.some((it) => it.period.k === p.k)).map((p) => (
          <div key={p.k}>
            <h3 className="border-b border-border bg-[#FAFAFA] px-6 py-2.5 text-sm font-bold text-heading">
              {p.label}, {p.from.slice(0, 6)} - {p.to.slice(0, 6)}
              <span className="ml-2 font-normal text-muted-foreground">{p.state === "running" ? "Running. Fix these now." : "Closed. Check these to approve."}</span>
            </h3>
            <ul>
              {items
                .filter((it) => it.period.k === p.k)
                .map((it) => {
                  const k = KIND[it.type];
                  return (
                    <li key={it.id} className="flex flex-wrap items-center gap-4 border-b border-border px-6 py-4 last:border-0">
                      <span className={`grid size-10 shrink-0 place-items-center rounded-full ${k.cls}`} aria-hidden="true">
                        <k.Icon className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-base font-bold leading-[1.37] text-foreground">{TITLE[it.type](it)}</p>
                        <p className="text-sm leading-[1.37] text-muted-foreground">
                          {it.type === "missing" ? (
                            <>
                              {it.reg.marker} marks this team · Check-in closes at {SESSION.closes}
                              {it.reminded && " · Reminder sent"}
                            </>
                          ) : (
                            <>
                              <Link to={regLink(it.reg, it.period)} className="text-primary underline">
                                {regName(it.reg)}
                              </Link>{" "}
                              · {it.what}
                            </>
                          )}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        {it.type === "missing" ? (
                          <>
                            <button
                              type="button"
                              disabled={it.reminded}
                              onClick={() => {
                                supervisorActions.remind(it.reg);
                                onDone(`Reminder sent to ${it.reg.marker}.`);
                              }}
                              className={`${smallOutline} disabled:cursor-not-allowed disabled:border-border disabled:text-muted-foreground disabled:hover:bg-white`}
                            >
                              {it.reminded ? "Reminder Sent" : `Remind ${it.reg.marker.split(" ")[0]}`}
                            </button>
                            <Link to={regLink(it.reg, it.period)} className={smallOutline}>
                              Open Register
                            </Link>
                          </>
                        ) : (
                          <button type="button" onClick={() => onCheck(it)} className={smallOutline} aria-label={`Check this day: ${it.worker.name}, ${DAYS[it.day - 1].date}`}>
                            Check This Day
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))
      )}
    </Card>
  );
}

/** Registers of a closed period with every day marked and nothing left to check. Approve them together. */
function ReadyToApprove({ period, rows, waiting, onDone }) {
  const [picked, setPicked] = useState(() => new Set(rows.map((x) => x.r.id)));
  const [dialog, setDialog] = useState(false);
  const chosen = rows.filter((x) => picked.has(x.r.id));
  const all = rows.length > 0 && chosen.length === rows.length;
  const toggle = (id) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  return (
    <Card
      id={`ready-h-${period.k}`}
      icon={ClipboardCheck}
      title={`Ready to Approve: ${period.label}`}
      count={rows.length}
      text={`${period.from} - ${period.to}. This period has closed. ${rows.length ? "Every day is marked and nothing is left to check." : ""}`}
      action={
        rows.length > 0 && (
          <button type="button" disabled={!chosen.length} onClick={() => setDialog(true)} className={primaryButton}>
            {chosen.length === 1 ? "Approve Register" : `Approve ${chosen.length || ""} Registers`.replace("  ", " ")}
          </button>
        )
      }
    >
      {rows.length === 0 ? (
        <p className="px-6 py-6 text-base text-muted-foreground">
          {waiting ? `${waiting} ${waiting === 1 ? "register has" : "registers have"} days to check above first.` : `Every register for ${period.label} is approved.`}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <caption className="sr-only">Registers ready to approve for {period.label}</caption>
            <thead>
              <tr className="border-y border-border bg-muted">
                <th scope="col" className="w-12 px-4 py-3">
                  <Tick checked={all} label="Select all registers ready to approve" onChange={() => setPicked(all ? new Set() : new Set(rows.map((x) => x.r.id)))} />
                </th>
                <th scope="col" className={th}>Team</th>
                <th scope="col" className={th}>Marked by</th>
                <th scope="col" className={`${th} text-right`}>Workers</th>
                <th scope="col" className={`${th} text-right`}>Present days</th>
                <th scope="col" className={`${th} text-right`}>Absent days</th>
                <th scope="col" className={th}>Evidence</th>
                <th scope="col" className={th}>
                  <span className="sr-only">Open</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ r, st, checked }) => (
                <tr key={r.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <Tick checked={picked.has(r.id)} label={`Select ${regName(r)}`} onChange={() => toggle(r.id)} />
                  </td>
                  <td className={td}>
                    <span className="font-medium">{regName(r)}</span>
                    <span className="block text-xs text-muted-foreground">{r.id}</span>
                  </td>
                  <td className={td}>{r.marker}</td>
                  <td className={`${td} text-right tabular-nums`}>{st.attendees}</td>
                  <td className={`${td} text-right tabular-nums`}>{st.present}</td>
                  <td className={`${td} text-right tabular-nums`}>{st.absent}</td>
                  <td className={td}>
                    <span className="rounded-xs bg-[#F1FFF8] px-2 py-0.5 text-xs font-semibold text-[#00703C]">{checked ? `${checked} checked` : "Clean"}</span>
                    {st.edits > 0 && <span className="ml-1 rounded-xs bg-chip px-2 py-0.5 text-xs font-semibold text-heading">{st.edits} changed</span>}
                  </td>
                  <td className={`${td} text-right`}>
                    <Link to={regLink(r, period)} aria-label={`Open ${regName(r)}`} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                      Open <ChevronRight className="size-4" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {dialog && (
        <ApproveDialog
          rows={chosen}
          period={period}
          onClose={() => setDialog(false)}
          onSaved={(msg) => {
            setPicked(new Set());
            onDone(msg);
          }}
        />
      )}
    </Card>
  );
}

/** The running period: every register can be opened and fixed, none can be approved until it closes. */
function RunningPeriod({ period, rows }) {
  return (
    <Card id="running-h" icon={CalendarClock} title={`${period.label}: Still Running`} text={`${period.from} - ${period.to}. Fix days and workers now. Approval opens when the period closes on ${period.to}.`}>
      <ul>
        {rows.map(({ r, st, issues }) => (
          <li key={r.id} className="flex flex-wrap items-center gap-4 border-b border-border px-6 py-4 last:border-0">
            <div className="min-w-0 flex-1">
              <Link to={regLink(r, period)} className="text-base font-medium text-primary underline">
                {regName(r)}
              </Link>
              <span className="mt-0.5 block text-sm text-muted-foreground">
                {r.id} · {st.workers} workers · Marked by {r.marker} · {st.daysMarked} of {st.daysSoFar} days so far
              </span>
            </div>
            {issues.length ? (
              <span className="rounded-xs bg-[#FFF4F4] px-2 py-0.5 text-xs font-semibold text-[#B91900]">
                {issues.length} {issues.length === 1 ? "thing" : "things"} to check
              </span>
            ) : (
              <span className="rounded-xs bg-chip px-2 py-0.5 text-xs font-semibold text-heading">Nothing to check</span>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Approved({ rows }) {
  if (!rows.length) return null;
  return (
    <Card id="approved-h" icon={CircleCheck} title="Approved" count={rows.length}>
      <ul>
        {rows.map(({ r, period, status }) => (
          <li key={`${r.id}|${period.k}`} className="flex flex-wrap items-center gap-4 border-b border-border px-6 py-4 last:border-0">
            <div className="min-w-0 flex-1">
              <Link to={regLink(r, period)} className="text-base font-medium text-primary underline">
                {regName(r)}
              </Link>
              <span className="mt-0.5 block text-sm text-muted-foreground">
                {period.label} · Approved by {status.by} on {new Date(status.at).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
              </span>
            </div>
            <span className="rounded-xs bg-[#F1FFF8] px-2 py-0.5 text-xs font-semibold text-[#00703C]">Approved</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function SupervisorHome() {
  const store = useSupervisorStore();
  const [toast, setToast] = useState("");
  const [check, setCheck] = useState(null);
  const closeToast = useCallback(() => setToast(""), []);
  const all = PERIODS.flatMap((period) =>
    SUP_REGISTERS.map((r) => {
      const issues = issuesOf(store, r, period);
      const flagged = (store.checked ?? []).filter((k) => k.startsWith(`${r.id}|`) && period.days.includes(Number(k.split("|")[2]))).length;
      return { r, period, st: registerStats(store, r, period), status: statusOf(store, r, period), issues, checked: flagged };
    }),
  );
  const open = all.filter((x) => x.status.state !== "approved");
  const order = { missing: 0, face: 1, place: 2, rule: 3, absent: 4 };
  const items = open.flatMap((x) => x.issues).sort((a, b) => a.period.k - b.period.k || order[a.type] - order[b.type]);
  const closed = PERIODS.filter((p) => p.state === "closed");
  const running = PERIODS.find((p) => p.state === "running");
  const now = all.filter((x) => x.period.k === running.k);
  const workers = now.reduce((n, x) => n + x.st.workers, 0);
  const markedToday = now.reduce((n, x) => n + x.st.markedToday, 0);
  const approved = all.filter((x) => x.status.state === "approved");

  return (
    <AppShell>
      <SupervisorLayout>
        <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "My Work" }]} />
        <div>
          <h1 className="font-condensed text-[40px] font-bold leading-[1.14] text-heading">My Work</h1>
          <p className="mt-2 text-base leading-[1.37] text-muted-foreground">
          {SUPERVISOR.area} · Today is {DAYS[TODAY - 1].date} 2026, day {TODAY - running.days[0] + 1} of {running.label}
          </p>
        </div>
        <div className="grid gap-4">
          <div>
            <StatStrip>
              <Stat label="Registers" value={SUP_REGISTERS.length} />
              <Stat label="Marked today" value={`${markedToday} of ${workers}`} tone={markedToday < workers ? "error" : undefined} />
              <Stat label="To check" value={items.length} tone={items.length ? "error" : undefined} />
              <Stat label="Approved" value={`${approved.length} of ${SUP_REGISTERS.length * closed.length}`} />
            </StatStrip>
          </div>
          <Attention items={items} onCheck={setCheck} onDone={setToast} />
          {closed.map((p) => {
            const rows = open.filter((x) => x.period.k === p.k && x.st.ready && x.issues.length === 0);
            const waiting = open.filter((x) => x.period.k === p.k).length - rows.length;
            return <ReadyToApprove key={`${p.k}-${rows.map((x) => x.r.id).join()}`} period={p} rows={rows} waiting={waiting} onDone={setToast} />;
          })}
          <RunningPeriod period={running} rows={now} />
          <Approved rows={approved} />
        </div>
        {check && <CheckDayDialog item={check} onClose={() => setCheck(null)} onSaved={setToast} />}
      </SupervisorLayout>
      <Toast text={toast} onClose={closeToast} />
    </AppShell>
  );
}
