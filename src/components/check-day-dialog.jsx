// "Check This Day": one flagged day, what happened, and the supervisor keeps or changes the mark.
import { useState } from "react";
import { MapPin, ScanFace } from "lucide-react";
import { RadioDot } from "@/components/flow-controls";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DAYS, EDIT_REASONS, SUPERVISOR, evidenceOf, supervisorActions } from "@/lib/supervisor-data";

const label = (v) => (v === "P" ? "Present" : "Absent");
const primaryButton =
  "inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-base font-medium text-primary-foreground hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const outlineButton =
  "inline-flex h-10 items-center justify-center rounded-md border border-primary bg-white px-6 text-base font-medium text-primary hover:bg-[#FBEEE8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** What is behind one marked day, as on the original evidence popup: times, face check attempt by attempt, where it was marked. */
export function Evidence({ reg, worker, day, value }) {
  if (value !== "P")
    return <div className="rounded-md border border-border bg-[#FAFAFA] px-3 py-2 text-sm text-[#363636]">Marked Absent by {reg.marker}. There is no check-in for this day.</div>;
  const ev = evidenceOf(reg, worker, day);
  const row = (k, v) => (
    <div>
      <dt className="text-xs text-muted-foreground">{k}</dt>
      <dd className="text-sm font-medium text-foreground">{v}</dd>
    </div>
  );
  return (
    <div className="grid gap-3 rounded-md border border-border bg-[#FAFAFA] px-3 py-3 text-sm text-[#363636]">
      <dl className="grid grid-cols-3 gap-3">
        {row("Check-in", ev.in)}
        {row("Check-out", ev.out)}
        {row("Worked", <span className={ev.fullDay ? "" : "text-[#B91900]"}>{ev.hours}</span>)}
      </dl>
      <div className="border-t border-border pt-2">
        <p className="flex items-center gap-1.5 text-xs font-bold text-heading">
          <ScanFace className="size-3.5" aria-hidden="true" /> Face check
        </p>
        {ev.face ? (
          <p className="mt-1">
            {ev.face.scores.map((sc, i) => (
              <span key={i} className={`mr-2 inline-block rounded-xs px-1.5 py-0.5 text-xs font-semibold ${sc >= ev.threshold ? "bg-[#F1FFF8] text-[#00703C]" : "bg-[#FFF4F4] text-[#B91900]"}`}>
                Attempt {i + 1}: {sc}%
              </span>
            ))}
            <span className="mt-1 block">
              {ev.face.pin ? `No attempt reached ${ev.threshold}%, so the worker used their PIN. This day has no face evidence.` : `Matched on attempt ${ev.face.scores.findIndex((x) => x >= ev.threshold) + 1} (needs ${ev.threshold}%).`}
            </span>
          </p>
        ) : (
          <p className="mt-1 text-[#B91900]">No face check was taken for this day.</p>
        )}
      </div>
      <div className="border-t border-border pt-2">
        <p className="flex items-center gap-1.5 text-xs font-bold text-heading">
          <MapPin className="size-3.5" aria-hidden="true" /> Where it was marked
        </p>
        <p className="mt-1">
          {ev.loc.lat}, {ev.loc.lng} · ±{ev.loc.accuracy} m ·{" "}
          {ev.loc.inside ? (
            <span className="font-semibold text-[#00703C]">Inside {reg.boundary}</span>
          ) : (
            <span className="font-semibold text-[#B91900]">
              {ev.loc.km} km outside {reg.boundary}
            </span>
          )}
        </p>
      </div>
    </div>
  );
}

export function CheckDayDialog({ item, onClose, onSaved }) {
  const { reg, worker, day, what, mark } = item;
  const [to, setTo] = useState(mark.value);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const changing = to !== mark.value;
  const save = (e) => {
    e.preventDefault();
    if (changing && !reason) return setError("Select a reason for this change.");
    if (changing && reason === "Other" && !note.trim()) return setError("Describe the reason in the note.");
    if (changing) supervisorActions.editMark({ reg, worker, day, from: mark.value, to, reason, note: note.trim() });
    supervisorActions.checkDay({ reg, worker, day });
    onSaved(changing ? `${worker.name}, ${DAYS[day - 1].date} changed to ${label(to)}.` : `${worker.name}, ${DAYS[day - 1].date} kept as ${label(to)}.`);
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle className="text-2xl font-bold leading-[1.14] text-heading">Check This Day</DialogTitle>
        <DialogDescription className="text-sm text-[#363636]">
          {worker.name}, {worker.role} · {reg.boundary}, {reg.team} · {DAYS[day - 1].date} 2026
        </DialogDescription>
        <p className="mt-1 rounded-md border border-[#F3D9A4] bg-[#FFF8E5] px-3 py-2 text-sm font-medium text-[#363636]">{what}</p>
        {mark.value === "P" && <Evidence reg={reg} worker={worker} day={day} value={mark.value} />}
        <form onSubmit={save} className="mt-2 grid gap-4">
          <fieldset>
            <legend className="text-sm font-medium text-foreground">This day is</legend>
            <div className="mt-2 flex gap-3">
              {["P", "A"].map((v) => (
                <label key={v} className={`flex flex-1 cursor-pointer items-center gap-2 rounded-md border px-3 py-2.5 text-sm ${to === v ? "border-primary bg-[#FBEEE8]" : "border-border"}`}>
                  <input
                    type="radio"
                    name="check-to"
                    value={v}
                    checked={to === v}
                    onChange={() => {
                      setTo(v);
                      setError("");
                    }}
                    className="sr-only"
                  />
                  <RadioDot selected={to === v} />
                  {label(v)}
                  {v === mark.value && <span className="text-xs text-muted-foreground">(as marked)</span>}
                </label>
              ))}
            </div>
          </fieldset>
          {changing && (
            <>
              <div>
                <label htmlFor="check-reason" className="text-sm font-medium text-foreground">
                  Reason <span className="text-[#B91900]">*</span>
                </label>
                <select
                  id="check-reason"
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setError("");
                  }}
                  className="mt-1 h-10 w-full rounded-md border border-[#505A5F] bg-white px-3 text-sm"
                >
                  <option value="">Select a reason</option>
                  {EDIT_REASONS.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="check-note" className="text-sm font-medium text-foreground">
                  Note {reason === "Other" ? <span className="text-[#B91900]">*</span> : <span className="font-normal text-muted-foreground">(optional)</span>}
                </label>
                <textarea id="check-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-md border border-[#505A5F] px-3 py-2 text-sm" />
              </div>
              <p className="text-xs text-muted-foreground">The change is saved under your name, {SUPERVISOR.name}, with the reason, in the change log and the Audit Log.</p>
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-[#B91900]">
              {error}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={onClose} className={outlineButton}>
              Cancel
            </button>
            <button type="submit" className={primaryButton}>
              {changing ? "Save Change" : `Keep ${label(to)}`}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
