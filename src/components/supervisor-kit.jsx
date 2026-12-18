// Small, reusable pieces for the proximity supervisor screens.
// Popups are white, short, and keep the detail behind "Show details".
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronDown, CircleCheck, Clock, Layers, Lock, ScanFace, TrendingDown, TrendingUp } from "lucide-react";
import { RadioDot } from "@/components/flow-controls";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DAYS, EDIT_REASONS, PERIODS, SESSION, SESSIONS, SUPERVISOR, THRESHOLD, TODAY, TODAY_LABEL, evidenceOf, markLabel, money, ownDays, periodName, regName, supervisorActions } from "@/lib/supervisor-data";

export const primaryButton =
  "inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-6 text-base font-medium text-primary-foreground hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-[#D6D5D4] disabled:text-[#505A5F]";
export const outlineButton =
  "inline-flex h-10 items-center justify-center gap-2 rounded-md border border-primary bg-white px-6 text-base font-medium text-primary hover:bg-[#FBEEE8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
export const th = "px-4 py-3 text-sm font-bold text-heading";
export const td = "px-4 py-3 text-sm text-foreground";
export const field = "h-10 w-full rounded-md border border-[#505A5F] bg-white px-3 text-sm text-foreground";
export const stamp = (iso) => new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** White popup shell: condensed title, one-line description, scrolls inside if it has to. */
export function Popup({ title, description, children, onClose, size = "max-w-lg" }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={`max-h-[90vh] ${size} gap-0 overflow-y-auto border-border bg-white p-6`}>
        <DialogTitle className="pr-8 text-2xl font-bold leading-[1.14] text-heading">{title}</DialogTitle>
        <DialogDescription className="mt-1.5 text-base leading-[1.37] text-[#505A5F]">{description}</DialogDescription>
        <div className="mt-5 grid gap-5">{children}</div>
      </DialogContent>
    </Dialog>
  );
}

/** Billing period picker; one choice drives every supervisor page. */
export function PeriodSelect({ value, onChange, id = "period" }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label htmlFor={id} className="text-base font-medium text-foreground">
        Billing period
      </label>
      <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))} className={`${field} w-auto min-w-[320px] text-base`}>
        {PERIODS.map((p) => (
          <option key={p.k} value={p.k}>
            {periodName(p)} {p.state === "running" ? "(running)" : ""}
          </option>
        ))}
      </select>
    </div>
  );
}

/** White section with an orange icon and a heading, as Overview and Quick Actions on the module landing page. */
export function LandingSection({ icon: Icon, title, id, children }) {
  return (
    <section aria-labelledby={id} className="rounded-md bg-white px-6 py-5 shadow-[0_1px_2px_rgba(0,0,0,0.16)]">
      <h2 id={id} className="flex items-center gap-2 text-2xl font-bold leading-[1.14] text-heading">
        <Icon className="size-6 text-primary" aria-hidden="true" />
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/**
 * Metric card: label, number, and a trend line coloured by whether the change is good or bad
 * (not by up or down). The whole card opens the list behind the number.
 */
export function MetricCard({ label, value, delta, good, trend, to }) {
  const better = good === "up" ? delta > 0 : good === "down" ? delta < 0 : null;
  const tone = !delta ? "text-[#505A5F]" : better === null ? "text-[#0057BD]" : better ? "text-[#00703C]" : "text-[#B91900]";
  const Icon = delta < 0 ? TrendingDown : TrendingUp;
  return (
    <Link
      to={to}
      className="group flex flex-col gap-1 rounded-md border border-[#D6D5D4] bg-gradient-to-br from-white to-[#F4F8FB] px-4 py-3 hover:border-primary hover:shadow-[0_1px_4px_rgba(0,0,0,0.16)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="flex items-center justify-between gap-2 text-sm text-[#505A5F]">
        {label}
        <ArrowRight className="size-4 shrink-0 text-primary" aria-hidden="true" />
      </span>
      <span className="text-2xl font-bold leading-[1.14] text-heading">{value}</span>
      {trend && (
        <span className={`flex items-center gap-1 text-xs font-medium ${tone}`}>
          {delta ? <Icon className="size-3.5" aria-hidden="true" /> : null}
          {trend}
        </span>
      )}
    </Link>
  );
}

/** Orange link with a small icon in front and a count badge after it. Never disabled. */
export function ActionLink({ to, label, count }) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-2 py-1.5 text-base font-medium text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      aria-label={count == null ? label : `${label}, ${count}`}
    >
      <Layers className="size-4" aria-hidden="true" />
      <span className="group-hover:underline">{label}</span>
      {count != null && (
        <span className={`min-w-6 rounded-full px-2 py-0.5 text-center text-xs font-bold ${count ? "bg-primary text-white" : "bg-[#EEEEEE] text-[#505A5F]"}`} aria-hidden="true">
          {count}
        </span>
      )}
    </Link>
  );
}

/** DIGIT menu card: title, one line, then the action links. */
export function QuickActionCard({ title, description, children }) {
  return (
    <div className="flex flex-col rounded-md border border-[#D6D5D4] bg-white">
      <div className="p-5">
        <h3 className="text-xl font-bold leading-[1.14] text-heading">{title}</h3>
        <p className="mt-2 text-base leading-[1.37] text-[#505A5F]">{description}</p>
      </div>
      <div className="grid gap-1 border-t border-[#D6D5D4] px-5 py-3">{children}</div>
    </div>
  );
}

export function EmptyState({ title, text, action }) {
  return (
    <div className="grid justify-items-center gap-2 px-4 py-12 text-center">
      <CircleCheck className="size-10 text-[#00703C]" aria-hidden="true" />
      <p className="text-lg font-bold text-heading">{title}</p>
      {text && <p className="max-w-md text-base text-[#505A5F]">{text}</p>}
      {action}
    </div>
  );
}

const STATUS_STYLE = {
  Locked: "bg-[#EEEEEE] text-[#363636]",
  "Has days waiting": "bg-[#FFF9F0] text-[#7A4D00]",
  Ready: "bg-[#F1FFF8] text-[#00703C]",
  "In progress": "bg-[#DEEFFF] text-[#0057BD]",
};
export function StatusChip({ status }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-xs px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[status]}`}>
      {status === "Locked" && <Lock className="size-3" aria-hidden="true" />}
      {status}
    </span>
  );
}

export const MarkChip = ({ value }) => {
  const s = { P: "bg-[#F1FFF8] text-[#00703C]", A: "bg-[#FFF4F4] text-[#B91900]", O: "bg-[#FFF9F0] text-[#7A4D00]" }[value];
  return s ? <span className={`rounded-xs px-2 py-0.5 text-xs font-semibold ${s}`}>{markLabel(value)}</span> : <span className="text-xs text-muted-foreground">Not marked</span>;
};

/** Before and after, side by side. */
export function BeforeAfter({ before, after }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-md border border-border bg-[#FAFAFA] px-4 py-3">
      <div>
        <p className="text-xs font-medium text-[#505A5F]">Before</p>
        <div className="mt-1 text-sm font-medium text-foreground">{before}</div>
      </div>
      <ArrowRight className="size-4 text-[#505A5F]" aria-hidden="true" />
      <div>
        <p className="text-xs font-medium text-[#505A5F]">After</p>
        <div className="mt-1 text-sm font-medium text-foreground">{after}</div>
      </div>
    </div>
  );
}

/** One line per session; the rest (face check, place) only when asked for. */
export function DaySummary({ reg, worker, day, value }) {
  const [more, setMore] = useState(false);
  const ev = evidenceOf(reg, worker, day, value);
  return (
    <div className="rounded-md border border-border">
      <ul className="divide-y divide-border">
        {ev.sessions.map((se) => (
          <li key={se.name} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
            <span className="font-medium text-foreground">{se.name}</span>
            {se.present ? <span className="text-[#363636]">Present, {se.in} to {se.out}</span> : <span className="font-semibold text-[#B91900]">Missed</span>}
          </li>
        ))}
      </ul>
      <button
        type="button"
        aria-expanded={more}
        onClick={() => setMore(!more)}
        className="flex w-full items-center gap-1 border-t border-border px-4 py-2 text-sm font-medium text-primary hover:bg-[#FBEEE8] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        <ChevronDown className={`size-4 transition-transform ${more ? "rotate-180" : ""}`} aria-hidden="true" />
        {more ? "Hide details" : "Show details"}
      </button>
      {more && (
        <ul className="grid gap-1.5 border-t border-border px-4 py-3 text-sm text-[#363636]">
          {ev.sessions
            .filter((se) => se.present)
            .map((se) => (
              <li key={se.name}>
                <b className="font-medium">{se.name}:</b> {se.face.pin ? "PIN used, face did not match" : `face matched ${se.face.score}%`} · {se.loc.inside ? `inside ${reg.boundary}` : `${se.loc.km} km outside ${reg.boundary}`}
              </li>
            ))}
          <li className="text-[#505A5F]">
            Day rate {money(ev.rate)} · Entry {ev.entry}
          </li>
        </ul>
      )}
    </div>
  );
}

export function ReasonFields({ reason, setReason, note, setNote, id }) {
  return (
    <>
      <div>
        <label htmlFor={`${id}-reason`} className="text-sm font-medium text-foreground">
          Reason <span className="text-[#B91900]">*</span>
        </label>
        <select id={`${id}-reason`} value={reason} onChange={(e) => setReason(e.target.value)} className={`mt-1 ${field}`}>
          <option value="">Select a reason</option>
          {EDIT_REASONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-note`} className="text-sm font-medium text-foreground">
          Note {reason === "Other" ? <span className="text-[#B91900]">*</span> : <span className="font-normal text-[#505A5F]">(optional)</span>}
        </label>
        <textarea id={`${id}-note`} rows={2} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-md border border-[#505A5F] px-3 py-2 text-sm" />
      </div>
    </>
  );
}

export function Choice({ name, value, current, onPick, title, text }) {
  const on = current === value;
  return (
    <label className={`flex flex-1 cursor-pointer items-start gap-2 rounded-md border px-3 py-2.5 text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary ${on ? "border-primary bg-[#FBEEE8]" : "border-border bg-white"}`}>
      <input type="radio" name={name} value={value} checked={on} onChange={() => onPick(value)} className="sr-only" />
      <RadioDot selected={on} />
      <span>
        <span className="block font-medium text-heading">{title}</span>
        {text && <span className="block text-[#505A5F]">{text}</span>}
      </span>
    </label>
  );
}

const Actions = ({ onClose, submit }) => (
  <div className="grid grid-cols-2 gap-3">
    <button type="button" onClick={onClose} className={outlineButton}>
      Cancel
    </button>
    <button type="submit" className={primaryButton}>
      {submit}
    </button>
  </div>
);

/** A worker missed a session: Accept (counts and is paid) or Reject (does not count), with a reason. */
export function ReasonDialog({ item, onClose, onSaved }) {
  const { reg, worker, day } = item;
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const save = (e) => {
    e.preventDefault();
    if (!to) return setError("Choose Accept or Reject.");
    if (!reason) return setError("Select a reason.");
    if (reason === "Other" && !note.trim()) return setError("Describe the reason in the note.");
    supervisorActions.editMark({ reg, worker, day, from: "O", to, reason, note: note.trim() });
    onSaved(`${worker.name}, ${DAYS[day - 1].date} ${to === "P" ? "accepted" : "rejected"}.`);
    onClose();
  };
  return (
    <Popup title="Missed Session" description={`${worker.name} · ${regName(reg)} · ${DAYS[day - 1].date}`} onClose={onClose}>
      <DaySummary reg={reg} worker={worker} day={day} value="O" />
      <form onSubmit={save} className="grid gap-4" noValidate>
        <fieldset>
          <legend className="text-sm font-medium text-foreground">
            Decision <span className="text-[#B91900]">*</span>
          </legend>
          <div className="mt-2 flex gap-3">
            <Choice name="decision" value="P" current={to} onPick={(v) => (setTo(v), setError(""))} title="Accept" text="Counts and is paid" />
            <Choice name="decision" value="A" current={to} onPick={(v) => (setTo(v), setError(""))} title="Reject" text="Does not count" />
          </div>
        </fieldset>
        <ReasonFields id="decide" reason={reason} setReason={(v) => (setReason(v), setError(""))} note={note} setNote={setNote} />
        {error && (
          <p role="alert" className="text-sm font-medium text-[#B91900]">
            {error}
          </p>
        )}
        <Actions onClose={onClose} submit="Save Decision" />
      </form>
    </Popup>
  );
}

/** Change one worker's day. Read-only once the register is approved. */
export function EditDayDialog({ cell, onClose, onSaved }) {
  const [to, setTo] = useState(cell.value === "P" ? "A" : "P");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const save = (e) => {
    e.preventDefault();
    if (!reason) return setError("Select a reason.");
    if (reason === "Other" && !note.trim()) return setError("Describe the reason in the note.");
    supervisorActions.editMark({ reg: cell.reg, worker: cell.worker, day: cell.day, from: cell.value, to, reason, note: note.trim() });
    onSaved(`${cell.worker.name}, ${DAYS[cell.day - 1].date} changed to ${markLabel(to)}.`);
    onClose();
  };
  const desc = `${cell.worker.name} · ${regName(cell.reg)} · ${DAYS[cell.day - 1].date}`;
  if (cell.readOnly)
    return (
      <Popup title="Day Details" description={desc} onClose={onClose}>
        <p className="flex items-center gap-2 text-sm text-[#363636]">
          <Lock className="size-4" aria-hidden="true" /> This register is approved, so this day can no longer be edited.
        </p>
        <DaySummary reg={cell.reg} worker={cell.worker} day={cell.day} value={cell.value} />
        <button type="button" onClick={onClose} className={outlineButton}>
          Close
        </button>
      </Popup>
    );
  return (
    <Popup title="Edit Attendance" description={desc} onClose={onClose}>
      <form onSubmit={save} className="grid gap-4" noValidate>
        <BeforeAfter before={<MarkChip value={cell.value} />} after={<MarkChip value={to} />} />
        <fieldset>
          <legend className="text-sm font-medium text-foreground">Change to</legend>
          <div className="mt-2 flex gap-3">
            <Choice name="to" value="P" current={to} onPick={setTo} title="Present" />
            <Choice name="to" value="A" current={to} onPick={setTo} title="Absent" />
          </div>
        </fieldset>
        <ReasonFields id="edit" reason={reason} setReason={(v) => (setReason(v), setError(""))} note={note} setNote={setNote} />
        {error && (
          <p role="alert" className="text-sm font-medium text-[#B91900]">
            {error}
          </p>
        )}
        <Actions onClose={onClose} submit="Save Change" />
      </form>
    </Popup>
  );
}

/** Check In: the face check starts on its own; the PIN is the backup. */
export function CheckInDialog({ onClose, onDone }) {
  const [step, setStep] = useState("checking");
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  useEffect(() => {
    if (step !== "checking") return;
    const t = setTimeout(() => setStep("matched"), 1500);
    return () => clearTimeout(t);
  }, [step]);
  const confirm = (method) => {
    supervisorActions.checkIn(method);
    onDone("You are checked in for today, 07:12.");
    onClose();
  };
  return (
    <Popup title="Check In" description={step === "pin" ? "Enter your 4-digit PIN." : "Look at the camera."} onClose={onClose} size="max-w-md">
      {step !== "pin" ? (
        <>
          <div className={`grid justify-items-center gap-3 rounded-md border px-4 py-8 text-center ${step === "matched" ? "border-[#B8E2CB] bg-[#F1FFF8]" : "border-border bg-[#FAFAFA]"}`}>
            {step === "matched" ? <CircleCheck className="size-14 text-[#00703C]" aria-hidden="true" /> : <ScanFace className="size-14 animate-pulse text-primary" aria-hidden="true" />}
            <p role="status" className="text-base font-medium text-foreground">
              {step === "checking" ? "Checking your face…" : "Face matched, 94%"}
            </p>
          </div>
          <button type="button" onClick={() => setStep("pin")} className="justify-self-start text-sm font-medium text-primary underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
            Face check not working? Use your PIN
          </button>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={onClose} className={outlineButton}>
              Cancel
            </button>
            <button type="button" disabled={step !== "matched"} onClick={() => confirm("Face matched, 94%")} className={primaryButton}>
              Check In
            </button>
          </div>
        </>
      ) : (
        <form
          className="grid gap-2"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!/^\d{4}$/.test(pin)) return setPinError("Enter your 4-digit PIN.");
            confirm("PIN");
          }}
        >
          <label htmlFor="own-pin" className="text-sm font-medium text-foreground">
            PIN
          </label>
          <input
            id="own-pin"
            autoFocus
            inputMode="numeric"
            maxLength={4}
            autoComplete="off"
            value={pin}
            onChange={(e) => (setPin(e.target.value.replace(/\D/g, "")), setPinError(""))}
            aria-invalid={!!pinError}
            aria-describedby={pinError ? "own-pin-error" : undefined}
            className="h-10 w-40 rounded-md border border-[#505A5F] px-3 text-base tracking-[0.4em]"
          />
          {pinError && (
            <p id="own-pin-error" className="text-sm font-medium text-[#B91900]">
              {pinError}
            </p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setStep("checking")} className={outlineButton}>
              Try Face Check
            </button>
            <button type="submit" className={primaryButton}>
              Check In
            </button>
          </div>
        </form>
      )}
    </Popup>
  );
}

/** Today's own attendance: date, status, one button. Kept apart from the registers. */
export function CheckInCard({ store, onDone }) {
  const [open, setOpen] = useState(false);
  const today = ownDays(store).find((d) => d.n === TODAY)?.rec;
  const status = !today ? "Not checked in" : today.out ? `Checked out ${today.out}` : `Checked in ${today.in}`;
  return (
    <section aria-labelledby="checkin-h" className="flex flex-wrap items-center justify-between gap-4 rounded-md bg-white px-6 py-5 shadow-[0_1px_2px_rgba(0,0,0,0.16)]">
      <div className="flex items-center gap-4">
        <span className={`grid size-12 shrink-0 place-items-center rounded-full ${today ? "bg-[#F1FFF8] text-[#00703C]" : "bg-[#FBEEE8] text-primary"}`} aria-hidden="true">
          {today ? <CircleCheck className="size-6" /> : <Clock className="size-6" />}
        </span>
        <div>
          <h2 id="checkin-h" className="text-xl font-bold leading-[1.14] text-heading">
            Check in today
          </h2>
          <p className="mt-1 text-base text-[#363636]">
            {TODAY_LABEL} · <span role="status">{status}</span>
            {!today && <span className="text-[#505A5F]"> · Open {SESSION.opens} to {SESSION.closes}</span>}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Link to="/supervisor/me" className="text-base font-medium text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
          My attendance
        </Link>
        {!today && (
          <button type="button" onClick={() => setOpen(true)} className={`${primaryButton} min-w-[140px]`}>
            Check In
          </button>
        )}
        {today && !today.out && (
          <button type="button" onClick={() => (supervisorActions.checkOut(), onDone("You are checked out, 17:45."))} className={`${primaryButton} min-w-[140px]`}>
            Check Out
          </button>
        )}
      </div>
      {open && <CheckInDialog onClose={() => setOpen(false)} onDone={onDone} />}
    </section>
  );
}

export const SESSION_NAMES = SESSIONS;
export const SUPERVISOR_NAME = SUPERVISOR.name;
