// The evidence behind one day (as on the Configure to Paid entry popup), and the dialog
// for judging a day that fell outside the rule (PRD: accept or reject, with a reason).
import { useState } from "react";
import { MapPin, ScanFace } from "lucide-react";
import { RadioDot } from "@/components/flow-controls";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DAYS, DAY_RULE, SUPERVISOR, THRESHOLD, evidenceOf, markLabel, money, supervisorActions } from "@/lib/supervisor-data";

const primaryButton =
  "inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-base font-medium text-primary-foreground hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const outlineButton =
  "inline-flex h-10 items-center justify-center rounded-md border border-primary bg-white px-6 text-base font-medium text-primary hover:bg-[#FBEEE8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

const chip = (ok, text) => (
  <span className={`rounded-xs px-1.5 py-0.5 text-xs font-semibold ${ok ? "bg-[#F1FFF8] text-[#00703C]" : "bg-[#FFF4F4] text-[#B91900]"}`}>{text}</span>
);

export function Evidence({ reg, worker, day, value, edit }) {
  const ev = evidenceOf(reg, worker, day, value);
  return (
    <div className="grid gap-3 text-sm text-[#363636]">
      <dl className="grid grid-cols-3 gap-3 rounded-md border border-border bg-[#FAFAFA] px-3 py-2.5">
        <div>
          <dt className="text-xs text-muted-foreground">Status</dt>
          <dd className="font-medium">{markLabel(value)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Deliveries</dt>
          <dd className="font-medium">{ev.deliveries || "—"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Day rate</dt>
          <dd className="font-medium">{money(ev.rate)}</dd>
        </div>
      </dl>
      {ev.sessions.map((se) => (
        <div key={se.name} className="rounded-md border border-border px-3 py-2.5">
          <p className="flex items-center justify-between text-sm font-bold text-heading">
            {se.name} {chip(se.present, se.present ? "Present" : "Absent")}
          </p>
          {se.present && (
            <div className="mt-2 grid gap-2">
              <p>
                In {se.in} · Out {se.out} · {se.duration}
                {se.late && <span className="ml-2">{chip(false, "Late check-in")}</span>}
              </p>
              <p className="flex flex-wrap items-center gap-1.5">
                <ScanFace className="size-4 text-heading" aria-hidden="true" />
                {se.face.scores.map((sc, i) => (
                  <span key={i}>{chip(sc >= THRESHOLD, `Attempt ${i + 1}: ${sc}%`)}</span>
                ))}
                <span className="text-muted-foreground">
                  {se.face.pin ? `None reached ${THRESHOLD}%, so the worker used a PIN. No face evidence.` : `Matched against ${THRESHOLD}%.`}
                </span>
              </p>
              <p className="flex flex-wrap items-center gap-1.5">
                <MapPin className="size-4 text-heading" aria-hidden="true" />
                {se.loc.lat}, {se.loc.lng} · ±{se.loc.accuracy} m · {se.loc.inside ? chip(true, `Inside ${reg.boundary}`) : chip(false, `${se.loc.km} km outside ${reg.boundary}`)}
              </p>
            </div>
          )}
        </div>
      ))}
      {edit && (
        <p className="rounded-md border border-[#F3D9A4] bg-[#FFF9F0] px-3 py-2">
          <b>Changed after marking.</b> {edit.by}: “{edit.reason}
          {edit.note ? ` (${edit.note})` : ""}”
        </p>
      )}
      <p className="text-xs text-muted-foreground">Entry {ev.entry}. The same ID is on the attendance and evidence reports.</p>
    </div>
  );
}

/** A day outside the rule: accept it (it counts and reaches the bill) or reject it (it does not). A reason is required either way. */
export function JudgeDialog({ item, onClose, onSaved }) {
  const { reg, worker, day, mark } = item;
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const save = (e) => {
    e.preventDefault();
    if (!to) return setError("Choose Accept or Reject.");
    if (!reason.trim()) return setError("Enter a reason. It stays on the record.");
    supervisorActions.editMark({ reg, worker, day, from: "O", to, reason: reason.trim(), note: "" });
    onSaved(`${worker.name}, ${DAYS[day - 1].date} ${to === "P" ? "accepted" : "rejected"}.`);
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogTitle className="text-2xl font-bold leading-[1.14] text-heading">Judge This Day</DialogTitle>
        <DialogDescription className="text-base text-[#363636]">
          {worker.name}, {worker.role} · {reg.boundary}, {reg.team} · {DAYS[day - 1].date} 2026. Outside the rule: {DAY_RULE}
        </DialogDescription>
        <Evidence reg={reg} worker={worker} day={day} value={mark.value} />
        <form onSubmit={save} className="mt-2 grid gap-4">
          <fieldset>
            <legend className="text-sm font-medium text-foreground">Decision</legend>
            <div className="mt-2 grid gap-2">
              {[
                ["P", "Accept", "The day counts and reaches the bill."],
                ["A", "Reject", "The day does not reach the bill."],
              ].map(([v, t, d]) => (
                <label key={v} className={`flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2.5 text-sm ${to === v ? "border-primary bg-[#FBEEE8]" : "border-border"}`}>
                  <input
                    type="radio"
                    name="judge"
                    value={v}
                    checked={to === v}
                    onChange={() => {
                      setTo(v);
                      setError("");
                    }}
                    className="sr-only"
                  />
                  <RadioDot selected={to === v} />
                  <span>
                    <b>{t}</b>
                    <span className="block text-muted-foreground">{d}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="judge-reason" className="text-sm font-medium text-foreground">
              Reason <span className="text-[#B91900]">*</span>
            </label>
            <textarea id="judge-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full rounded-md border border-[#505A5F] px-3 py-2 text-sm" />
          </div>
          {error && (
            <p role="alert" className="text-sm text-[#B91900]">
              {error}
            </p>
          )}
          <p className="text-xs text-muted-foreground">Your decision is saved under your name, {SUPERVISOR.name}, with the reason, in the change log and the Audit Log.</p>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={onClose} className={outlineButton}>
              Cancel
            </button>
            <button type="submit" className={primaryButton}>
              Save Decision
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
