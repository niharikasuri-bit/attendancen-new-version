// Sample data for the proximity supervisor's screens: their registers, the workers on them,
// the marks the team supervisors made, and the supervisor's own attendance.
// Edits and check-ins are saved to localStorage under their own key.
import { useSyncExternalStore } from "react";
import { attendanceActions } from "@/lib/attendance-store";

export const SUPERVISOR = { name: "Musa Danladi", role: "Proximity Supervisor", area: "Rishi and Tilden Fulani wards, Toro LGA", reportsTo: "Sani Abdullahi, LGA Supervisor" };

/**
 * Two billing periods. Period 1 has closed, so its registers can be approved.
 * Period 2 is running: its days can be reviewed and fixed, but not approved until it closes.
 */
export const PERIODS = [
  { k: 1, label: "Period 1", from: "01 Jul 2026", to: "07 Jul 2026", days: [1, 2, 3, 4, 5, 6, 7], state: "closed" },
  { k: 2, label: "Period 2", from: "08 Jul 2026", to: "14 Jul 2026", days: [8, 9, 10, 11, 12, 13, 14], state: "running" },
];
/** The running period. */
export const PERIOD = PERIODS[1];
/** 11 Jul is "today" in this prototype: day 4 of Period 2. */
export const TODAY = 11;
/** Every day of both periods. DAYS[n - 1] is day n. */
export const DAYS = Array.from({ length: 14 }, (_, i) => ({ n: i + 1, date: `${String(i + 1).padStart(2, "0")} Jul` }));
export const periodOf = (k) => PERIODS.find((p) => p.k === Number(k)) ?? PERIOD;
export const daysOf = (period) => DAYS.filter((d) => period.days.includes(d.n));
/** A full day needs this many hours between check-in and check-out. */
export const FULL_DAY_HOURS = 6;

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
  if (FLAGS.some((f) => f.register === reg.id && f.worker === worker.id && f.day === day)) return "P";
  return hash(`${worker.id}-${day}`) % 9 === 0 ? "A" : "P";
}

const KEY = "attendanceNewVersionSupervisor2";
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

/** Register status for a period: In review (default) or Approved. */
export const statusOf = (s, reg, period = PERIOD) => s.status?.[`${reg.id}|${period.k}`] ?? { state: "review" };

/** The mark that stands now: the latest edit, or the team supervisor's original mark. */
export function markOf(s, reg, worker, day) {
  if (!onRegister(worker, day)) return { value: null, original: null, edited: false, off: true };
  const edit = s.edits.find((e) => e.register === reg.id && e.worker === worker.id && e.day === day);
  return { value: edit ? edit.to : seedMark(reg, worker, day), original: seedMark(reg, worker, day), edited: !!edit };
}

export function registerStats(s, reg, period = PERIOD) {
  const days = daysOf(period);
  let present = 0;
  let absent = 0;
  let markedToday = 0;
  let absentToday = 0;
  const workers = workersOf(s, reg);
  let missing = 0;
  for (const w of workers)
    for (const d of days) {
      if (d.n <= TODAY && onRegister(w, d.n) && !markOf(s, reg, w, d.n).value) missing++;
      const m = markOf(s, reg, w, d.n).value;
      if (m === "P") present++;
      if (m === "A") absent++;
      if (d.n === TODAY && m) markedToday++;
      if (d.n === TODAY && m === "A") absentToday++;
    }
  const daysMarked = days.filter((d) => workers.some((w) => markOf(s, reg, w, d.n).value)).length;
  const inPeriod = (day) => period.days.includes(day);
  const edits = s.edits.filter((e) => e.register === reg.id && inPeriod(e.day)).length + (s.roster ?? []).filter((c) => c.register === reg.id && inPeriod(c.from)).length;
  const last = Math.min(TODAY, period.days[period.days.length - 1]);
  const people = workers.filter((w) => onRegister(w, last) || days.some((d) => d.n <= TODAY && onRegister(w, d.n)));
  return { present, absent, markedToday, absentToday, daysMarked, daysSoFar: days.filter((d) => d.n <= TODAY).length, edits, attendees: people.length, workers: workers.filter((w) => w.until == null || w.until >= TODAY).length, ready: missing === 0 };
}

/**
 * Days the rule could not settle on its own: the face check did not pass, the day was shorter
 * than a full day, or it was marked outside the register's area. Each needs the supervisor to
 * keep it or change it, with a reason.
 */
export const FLAGS = [
  { register: "WR/2026-27/07/01/000360", worker: "W14-04", day: 2, type: "face", what: "Face did not match (best 61% against 75%). Zainab Garba used the worker's PIN instead.", ev: { face: { scores: [58, 61, 55], pin: true } } },
  { register: "WR/2026-27/07/01/000361", worker: "W15-03", day: 5, type: "rule", what: "Worked 1 h 25 min (11:40 to 13:05). A full day needs 6 hours.", ev: { in: "11:40", out: "13:05" } },
  { register: "WR/2026-27/07/01/000362", worker: "W16-02", day: 6, type: "place", what: "Marked 3.2 km outside Tilden Fulani.", ev: { loc: { inside: false, km: 3.2 } } },
  { register: "WR/2026-27/07/01/000360", worker: "W14-06", day: 9, type: "face", what: "No face check. Zainab Garba marked this day without a photo.", ev: { face: null } },
  { register: "WR/2026-27/07/01/000361", worker: "W15-05", day: 10, type: "rule", what: "Worked 3 h 20 min (08:10 to 11:30). A full day needs 6 hours.", ev: { in: "08:10", out: "11:30" } },
];
const flagOf = (regId, workerId, day) => FLAGS.find((f) => f.register === regId && f.worker === workerId && f.day === day);

const pad = (n) => String(n).padStart(2, "0");
/** What is behind one marked day: times, the face check attempt by attempt, and where it was marked. */
export function evidenceOf(reg, worker, day) {
  const h = hash(`${worker.id}-${day}-ev`);
  const f = flagOf(reg.id, worker.id, day);
  const inMin = 6 * 60 + 30 + (h % 55);
  const outMin = 17 * 60 + (h % 50);
  const base = {
    in: `${pad(Math.floor(inMin / 60))}:${pad(inMin % 60)}`,
    out: `${pad(Math.floor(outMin / 60))}:${pad(outMin % 60)}`,
    face: { scores: [86 + (h % 11)], pin: false },
    threshold: 75,
    loc: { inside: true, accuracy: 4 + (h % 9), lat: (10.3 + (h % 97) / 1000).toFixed(4), lng: (9.1 + (h % 89) / 1000).toFixed(4) },
  };
  const ev = { ...base, ...(f?.ev ?? {}), loc: { ...base.loc, ...(f?.ev?.loc ?? {}) } };
  const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const mins = toMin(ev.out) - toMin(ev.in);
  return { ...ev, hours: `${Math.floor(mins / 60)} h ${pad(mins % 60)} min`, fullDay: mins >= FULL_DAY_HOURS * 60, flag: f ?? null };
}

const dayKey = (reg, worker, day) => `${reg}|${worker}|${day}`;

/**
 * Everything that needs the proximity supervisor before a register can be approved for a period:
 * a team that has not submitted today, days the rule could not settle, and today's absences.
 * Items they have checked drop off. Not-submitted items stay until the team submits.
 */
export function issuesOf(s, reg, period = PERIOD) {
  const out = [];
  const st = registerStats(s, reg, period);
  const workers = workersOf(s, reg);
  const done = new Set(s.checked ?? []);
  const running = period.state === "running";
  if (running && !st.markedToday) out.push({ id: `ns|${reg.id}`, type: "missing", reg, period, reminded: (s.reminded ?? []).includes(reg.id) });
  for (const f of FLAGS.filter((f) => f.register === reg.id && period.days.includes(f.day) && f.day <= TODAY)) {
    const w = workers.find((x) => x.id === f.worker);
    if (!w || done.has(dayKey(reg.id, w.id, f.day))) continue;
    out.push({ id: dayKey(reg.id, w.id, f.day), type: f.type, reg, period, worker: w, day: f.day, what: f.what, mark: markOf(s, reg, w, f.day) });
  }
  if (running)
    for (const w of workers) {
      const m = markOf(s, reg, w, TODAY);
      if (m.value !== "A" || done.has(dayKey(reg.id, w.id, TODAY))) continue;
      out.push({ id: dayKey(reg.id, w.id, TODAY), type: "absent", reg, period, worker: w, day: TODAY, what: `Marked Absent by ${reg.marker} today.`, mark: m });
    }
  return out;
}

/** Stamps use the prototype's "today" (11 Jul 2026) with the real time of day, so dates line up with the periods. */
const nowStamp = () => {
  const d = new Date();
  return `2026-07-${String(TODAY).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:00`;
};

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
  /** Approve registers for a closed period. Approval closes them: days and workers can no longer be changed. */
  approve(regs, period, comment) {
    const s = get();
    const status = { ...s.status };
    for (const r of regs) status[`${r.id}|${period.k}`] = { state: "approved", by: SUPERVISOR.name, at: nowStamp(), comment };
    save({ status });
    attendanceActions.log(
      regs.map((r) => ({
        action: "Register Approved",
        register: r.id,
        details: `${r.boundary}, ${r.team} approved for ${period.label} (${period.from} - ${period.to}).${comment ? ` Comment: ${comment}` : ""}`,
        user: SUPERVISOR.name,
        role: SUPERVISOR.role,
      })),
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

/** The supervisor's own days in a period. Period 1 is approved; in Period 2, today is whatever they have done on this page. */
export const OWN_APPROVAL = { 1: { by: "Sani Abdullahi", at: "08 Jul 2026" } };
export function ownDays(s, period = PERIOD) {
  const past = {
    1: { in: "06:48", out: "17:30", method: "Face matched, 94%" },
    2: { in: "07:05", out: "17:52", method: "Face matched, 91%" },
    3: { in: "06:59", out: "17:41", method: "PIN, face did not match" },
    4: { in: "06:52", out: "17:20", method: "Face matched, 93%" },
    5: { in: "07:10", out: "17:35", method: "Face matched, 90%" },
    6: { in: "06:44", out: "17:12", method: "Face matched, 95%" },
    7: { in: "07:02", out: "16:58", method: "Face matched, 92%" },
    8: { in: "06:51", out: "17:28", method: "Face matched, 94%" },
    9: { in: "07:08", out: "17:44", method: "Face matched, 89%" },
    10: { in: "06:57", out: "17:31", method: "PIN, face did not match" },
  };
  return daysOf(period).map((d) => {
    const rec = d.n < TODAY ? past[d.n] ?? null : d.n === TODAY ? s.own[TODAY] ?? null : null;
    return { ...d, rec, future: d.n > TODAY };
  });
}
