// Sample data for the proximity supervisor's screens: their registers, the workers on them,
// the marks the team supervisors made, and the supervisor's own attendance.
// Edits and check-ins are saved to localStorage under their own key.
import { useSyncExternalStore } from "react";
import { attendanceActions } from "@/lib/attendance-store";

export const SUPERVISOR = { name: "Musa Danladi", role: "Proximity Supervisor", area: "Rishi and Tilden Fulani wards, Toro LGA", reportsTo: "Sani Abdullahi, LGA Supervisor" };

export const PERIOD = { label: "Period 1", from: "01 Jul 2026", to: "07 Jul 2026" };
/** Day 4 of 7 is "today" in this prototype. */
export const TODAY = 4;
export const DAYS = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ n, date: `0${n} Jul` }));

export const SESSION = { opens: "06:30", closes: "12:00", checkOutBy: "Attendee" };

export const EDIT_REASONS = [
  "Network outage at the hub",
  "Marked wrong by mistake",
  "Worker was on approved duty elsewhere",
  "Face check failed, identity confirmed in person",
  "Other",
];

const team = (prefix, names, roles) => names.map((name, i) => ({ id: `${prefix}-${String(i + 1).padStart(2, "0")}`, name, role: roles[i] ?? "Distributor" }));

export const SUP_REGISTERS = [
  {
    id: "WR/2026-27/07/01/000360",
    boundary: "Rishi",
    team: "Team 14",
    event: "Distribution",
    marker: "Zainab Garba",
    workers: team("W14", ["Amina Gidado", "Sani Bappah", "Hauwa Jauro", "Yusuf Tanko", "Fatima Dauda", "Garba Lawan", "Rukayya Maigari", "Idris Zakari"], [
      "Distributor", "Distributor", "Distributor", "Distributor", "Field support", "Registrar", "Distributor", "Distributor",
    ]),
  },
  {
    id: "WR/2026-27/07/01/000361",
    boundary: "Rishi",
    team: "Team 15",
    event: "Distribution",
    marker: "Grace Bitrus",
    workers: team("W15", ["Bilkisu Ahmed", "Usman Saleh", "Halima Bello", "Ibrahim Kabir", "Maryam Sani", "Aliyu Hassan"], [
      "Distributor", "Distributor", "Registrar", "Distributor", "Field support", "Distributor",
    ]),
  },
  {
    id: "WR/2026-27/07/01/000362",
    boundary: "Tilden Fulani",
    team: "Team 16",
    event: "Distribution",
    marker: "Bala Haruna",
    workers: team("W16", ["Zainab Musa", "Abubakar Idris", "Hadiza Umar", "Kabiru Adamu", "Safiya Lawal", "Tanimu Yakubu", "Asmau Garba"], [
      "Distributor", "Distributor", "Distributor", "Registrar", "Distributor", "Field support", "Distributor",
    ]),
  },
];

// Fixed sample marks: a few absences, day 4 marked only by the first teams so far.
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
function seedMark(reg, worker, day) {
  if (day > TODAY) return null;
  if (day === TODAY && reg.team === "Team 16") return null; // Team 16 has not submitted today yet
  return hash(`${worker.id}-${day}`) % 9 === 0 ? "A" : "P";
}

const KEY = "attendanceNewVersionSupervisor";
const EMPTY = { edits: [], own: {}, log: [], roster: [], status: {}, checked: [], reminded: [] };
let state = EMPTY;
let loaded = false;
const listeners = new Set();
function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) state = { ...EMPTY, ...JSON.parse(saved) };
  } catch {
    // ignore corrupt storage
  }
}
function save(patch) {
  load();
  state = { ...state, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
  listeners.forEach((l) => l());
}
const get = () => (load(), state);
export const useSupervisorStore = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), get, () => EMPTY);

export const WORKER_REASONS = ["Worker left the campaign", "Worker was mapped to the wrong register", "Worker never came", "Worker is ill", "Other"];

/**
 * The workers on a register now, after the supervisor's moves, replacements and de-enrollments.
 * Each worker carries the days they are on this register: from (first day) and until (last day, or null).
 * Days outside that range are not marked here; days already worked stay where they were worked.
 */
export function workersOf(s, reg) {
  let list = reg.workers.map((w) => ({ ...w, from: 1, until: null, notes: [] }));
  for (const c of s.roster ?? []) {
    const end = (id, text) => {
      list = list.map((w) => (w.id === id ? { ...w, until: c.from - 1, notes: [...w.notes, text] } : w));
    };
    if (c.register === reg.id) {
      if (c.type === "move") end(c.worker.id, `Moved to ${c.toLabel} from ${DAYS[c.from - 1].date}`);
      if (c.type === "deenrol") end(c.worker.id, `De-enrolled from ${DAYS[c.from - 1].date}`);
      if (c.type === "replace") {
        end(c.worker.id, `Replaced by ${c.newWorker.name} from ${DAYS[c.from - 1].date}`);
        list.push({ ...c.newWorker, from: c.from, until: null, notes: [`Replaces ${c.worker.name} from ${DAYS[c.from - 1].date}`] });
      }
    }
    if (c.type === "move" && c.to === reg.id)
      list.push({ ...c.worker, from: c.from, until: null, notes: [`Moved from ${c.fromLabel} from ${DAYS[c.from - 1].date}`] });
  }
  return list;
}

const onRegister = (worker, day) => day >= (worker.from ?? 1) && (worker.until == null || day <= worker.until);

/** Register status for the period: In review (default) or Approved. */
export const statusOf = (s, reg) => s.status?.[reg.id] ?? { state: "review" };

/** The mark that stands now: the latest edit, or the team supervisor's original mark. */
export function markOf(s, reg, worker, day) {
  if (!onRegister(worker, day)) return { value: null, original: null, edited: false, off: true };
  const edit = s.edits.find((e) => e.register === reg.id && e.worker === worker.id && e.day === day);
  return { value: edit ? edit.to : seedMark(reg, worker, day), original: seedMark(reg, worker, day), edited: !!edit };
}

export function registerStats(s, reg) {
  let present = 0;
  let absent = 0;
  let markedToday = 0;
  let absentToday = 0;
  const workers = workersOf(s, reg);
  let missing = 0;
  for (const w of workers)
    for (const d of DAYS) {
      if (d.n <= TODAY && onRegister(w, d.n) && !markOf(s, reg, w, d.n).value) missing++;
      const m = markOf(s, reg, w, d.n).value;
      if (m === "P") present++;
      if (m === "A") absent++;
      if (d.n === TODAY && m) markedToday++;
      if (d.n === TODAY && m === "A") absentToday++;
    }
  const daysMarked = DAYS.filter((d) => workers.some((w) => markOf(s, reg, w, d.n).value)).length;
  const edits = s.edits.filter((e) => e.register === reg.id).length + (s.roster ?? []).filter((c) => c.register === reg.id).length;
  return { present, absent, markedToday, absentToday, daysMarked, edits, workers: workers.filter((w) => w.until == null || w.until >= TODAY).length, ready: missing === 0 };
}

/** Days the app flagged when the team supervisor marked them: the face check did not pass. */
export const FACE_FLAGS = [
  { register: "WR/2026-27/07/01/000360", worker: "W14-04", day: 2, what: "Face did not match (58%). Zainab Garba used the worker's PIN instead." },
  { register: "WR/2026-27/07/01/000361", worker: "W15-03", day: 3, what: "No face check. Grace Bitrus marked this day without a photo." },
];

const dayKey = (reg, worker, day) => `${reg}|${worker}|${day}`;

/**
 * Everything that needs the proximity supervisor before a register can be approved:
 * teams that have not submitted today, failed face checks, and today's absences to confirm.
 * Items they have checked drop off. Not-submitted items stay until the team submits.
 */
export function issuesOf(s, reg) {
  const out = [];
  const st = registerStats(s, reg);
  const workers = workersOf(s, reg);
  const done = new Set(s.checked ?? []);
  if (!st.markedToday)
    out.push({ id: `ns|${reg.id}`, type: "missing", reg, reminded: (s.reminded ?? []).includes(reg.id) });
  for (const f of FACE_FLAGS.filter((f) => f.register === reg.id)) {
    const w = workers.find((x) => x.id === f.worker);
    if (!w || done.has(dayKey(reg.id, w.id, f.day))) continue;
    out.push({ id: dayKey(reg.id, w.id, f.day), type: "face", reg, worker: w, day: f.day, what: f.what, mark: markOf(s, reg, w, f.day) });
  }
  for (const w of workers) {
    const m = markOf(s, reg, w, TODAY);
    if (m.value !== "A" || done.has(dayKey(reg.id, w.id, TODAY))) continue;
    out.push({ id: dayKey(reg.id, w.id, TODAY), type: "absent", reg, worker: w, day: TODAY, what: `Marked Absent by ${reg.marker} today.`, mark: m });
  }
  return out;
}

const nowStamp = () => new Date().toISOString();

export const supervisorActions = {
  editMark({ reg, worker, day, from, to, reason, note }) {
    const s = get();
    const rest = s.edits.filter((e) => !(e.register === reg.id && e.worker === worker.id && e.day === day));
    // An edit back to the original mark removes the override but stays in the change log.
    const original = seedMark(reg, worker, day);
    const entry = { id: `ed-${Date.now().toString(36)}`, register: reg.id, worker: worker.id, workerName: worker.name, day, from, to, reason, note, by: SUPERVISOR.name, at: nowStamp() };
    const edits = to === original ? rest : [...rest, entry];
    save({ edits, log: [entry, ...(s.log ?? [])] });
    attendanceActions.log([
      {
        action: "Attendance Edited",
        register: reg.id,
        details: `${worker.name}, ${DAYS[day - 1].date}: ${from === "P" ? "Present" : "Absent"} to ${to === "P" ? "Present" : "Absent"}. Reason: ${reason}${note ? ` (${note})` : ""}`,
        user: SUPERVISOR.name,
        role: SUPERVISOR.role,
      },
    ]);
  },
  /** Move, replace or de-enroll a worker from a day. type: move | replace | deenrol. */
  changeWorker({ reg, worker, type, from, to, newName, reason, note }) {
    const s = get();
    const target = SUP_REGISTERS.find((r) => r.id === to);
    const regLabel = (r) => `${r.boundary}, ${r.team}`;
    const entry = {
      id: `ro-${Date.now().toString(36)}`,
      register: reg.id,
      type,
      worker: { id: worker.id, name: worker.name, role: worker.role },
      from,
      reason,
      note,
      by: SUPERVISOR.name,
      at: nowStamp(),
      ...(type === "move" && { to, toLabel: regLabel(target), fromLabel: regLabel(reg) }),
      ...(type === "replace" && { newWorker: { id: `${worker.id}-R${(s.roster ?? []).length + 1}`, name: newName, role: worker.role } }),
    };
    const what =
      type === "move" ? `${worker.name} moved to ${regLabel(target)}` : type === "replace" ? `${worker.name} replaced by ${newName}` : `${worker.name} de-enrolled`;
    save({ roster: [...(s.roster ?? []), entry] });
    attendanceActions.log([
      {
        action: type === "move" ? "User Moved" : type === "replace" ? "User Replaced" : "User Removed",
        register: reg.id,
        details: `${what} from ${DAYS[from - 1].date}. Days before stay with the worker who worked them. Reason: ${reason}${note ? ` (${note})` : ""}`,
        user: SUPERVISOR.name,
        role: SUPERVISOR.role,
      },
    ]);
  },
  /** Approve registers for the period. Once approved, attendance and workers can no longer be changed. */
  approve(regs) {
    const s = get();
    const status = { ...s.status };
    for (const r of regs) status[r.id] = { state: "approved", by: SUPERVISOR.name, at: nowStamp() };
    save({ status });
    attendanceActions.log(
      regs.map((r) => ({ action: "Register Approved", register: r.id, details: `${r.boundary}, ${r.team} approved for ${PERIOD.label}.`, user: SUPERVISOR.name, role: SUPERVISOR.role })),
    );
  },
  /** The supervisor has looked at a flagged day and kept or changed it. */
  checkDay({ reg, worker, day }) {
    const s = get();
    save({ checked: [...new Set([...(s.checked ?? []), dayKey(reg.id, worker.id, day)])] });
  },
  remind(reg) {
    const s = get();
    save({ reminded: [...new Set([...(s.reminded ?? []), reg.id])] });
    attendanceActions.log([{ action: "Reminder Sent", register: reg.id, details: `${reg.marker} reminded to submit today's attendance for ${reg.boundary}, ${reg.team}.`, user: SUPERVISOR.name, role: SUPERVISOR.role }]);
  },
  checkIn(method) {
    const s = get();
    save({ own: { ...s.own, [TODAY]: { in: "07:12", method, out: null } } });
    attendanceActions.log([{ action: "Checked In", details: `${SUPERVISOR.name} checked in at 07:12 (${method}).`, user: SUPERVISOR.name, role: SUPERVISOR.role }]);
  },
  checkOut() {
    const s = get();
    save({ own: { ...s.own, [TODAY]: { ...s.own[TODAY], out: "17:45" } } });
    attendanceActions.log([{ action: "Checked Out", details: `${SUPERVISOR.name} checked out at 17:45.`, user: SUPERVISOR.name, role: SUPERVISOR.role }]);
  },
  reset() {
    save(EMPTY);
  },
};

/** The supervisor's own days: 1–3 are done; today is whatever they have done on this page. */
export function ownDays(s) {
  const past = { 1: { in: "06:48", out: "17:30", method: "Face matched, 94%" }, 2: { in: "07:05", out: "17:52", method: "Face matched, 91%" }, 3: { in: "06:59", out: "17:41", method: "PIN, face did not match" } };
  return DAYS.map((d) => {
    const rec = d.n < TODAY ? past[d.n] : d.n === TODAY ? s.own[TODAY] ?? null : null;
    return { ...d, rec, future: d.n > TODAY };
  });
}
