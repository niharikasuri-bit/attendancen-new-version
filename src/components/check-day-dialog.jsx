// "Check This Day": one flagged day, what happened, and the supervisor keeps or changes the mark.
import { useState } from "react";
import { RadioDot } from "@/components/flow-controls";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DAYS, EDIT_REASONS, SUPERVISOR, supervisorActions } from "@/lib/supervisor-data";

const label = (v) => (v === "P" ? "Present" : "Absent");
const primaryButton =
  "inline-flex h-10 items-center justify-center rounded-sm bg-primary px-4 text-sm font-medium text-primary-foreground hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const outlineButton =
  "inline-flex h-10 items-center justify-center rounded-sm border border-primary bg-white px-4 text-sm font-medium text-primary hover:bg-[#FBEEE8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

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
        <DialogTitle className="font-condensed text-2xl font-bold text-heading">Check This Day</DialogTitle>
        <DialogDescription className="text-sm text-[#363636]">
          {worker.name}, {worker.role} · {reg.boundary}, {reg.team} · {DAYS[day - 1].date} 2026
        </DialogDescription>
        <div className="mt-1 rounded-md border border-border bg-[#FAFAFA] px-3 py-2 text-sm text-[#363636]">{what}</div>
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
