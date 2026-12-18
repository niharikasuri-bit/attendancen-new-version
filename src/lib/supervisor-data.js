// Mock data for the proximity supervisor: the registers in their area, the workers on them,
// the marks the team supervisors made, days where a worker missed a session, and the
// supervisor's own attendance. Changes are saved to localStorage under their own key.
import { useSyncExternalStore } from "react";
import { attendanceActions } from "@/lib/attendance-store";

export const SUPERVISOR = { name: "Musa Danladi", role: "Proximity Supervisor", area: "Rishi and Tilden Fulani wards, Toro LGA", reportsTo: "Sani Abdullahi, LGA Supervisor" };

const pad = (n) => String(n).padStart(2, "0");

/** 21 days: 24 Jun to 14 Jul 2026. DAYS[n - 1] is day n. */
export const DAYS = Array.from({ length: 21 }, (_, i) => {
  const n = i + 1;
  return { n, date: n <= 7 ? `${23 + n} Jun` : `${pad(n - 7)} Jul` };
});
/** Today in this prototype: 11 Jul 2026. */
export const TODAY = 18;
export const TODAY_LABEL = "11 Jul 2026";

/**
 * Three billing periods. Period 1 is approved and locked, Period 2 has closed and is waiting
 * for approval, Period 3 is running: its days can be reviewed, but it cannot be approved until it ends.
 */
export const PERIODS = [
  { k: 1, label: "Period 1", from: "24 Jun 2026", to: "30 Jun 2026", days: [1, 2, 3, 4, 5, 6, 7], state: "closed" },
  { k: 2, label: "Period 2", from: "01 Jul 2026", to: "07 Jul 2026", days: [8, 9, 10, 11, 12, 13, 14], state: "closed" },
  { k: 3, label: "Period 3", from: "08 Jul 2026", to: "14 Jul 2026", days: [15, 16, 17, 18, 19, 20, 21], state: "running" },
];
/** The running period. */
export const PERIOD = PERIODS[2];
export const periodOf = (k) => PERIODS.find((p) => p.k === Number(k)) ?? PERIODS[1];
export const daysOf = (period) => DAYS.filter((d) => period.days.includes(d.n));
export const periodName = (p) => `${p.label}, ${p.from.slice(0, 6)} to ${p.to}`;

export const SESSION = { opens: "06:30", closes: "12:00", checkOutBy: "Attendee" };
export const SESSIONS = ["Session 1", "Session 2"];
export const THRESHOLD = 85;

/** Reasons for a decision or a change, from the Configure to Paid prototype, plus Other. */
export const EDIT_REASONS = [
  "Worker was present; phone had no network",
  "Marked by mistake",
  "Confirmed absent by the hub",
  "Face check failed but identity confirmed in person",
  "Other",
];
export const WORKER_REASONS = ["Worker left the campaign", "Worker was mapped to the wrong register", "Worker never came", "Worker is ill", "Other"];

const RATE = { Distributor: 12, Registrar: 10, "Field support": 10 };
export const rateOf = (role) => RATE[role] ?? 12;
export const money = (n) => `$${Number(n).toLocaleString("en-US")}`;

// ---- Registers ----
const FIRST = ["Amina", "Sani", "Hauwa", "Yusuf", "Fatima", "Garba", "Rukayya", "Idris", "Bilkisu", "Usman", "Halima", "Ibrahim", "Maryam", "Aliyu", "Zainab", "Abubakar", "Hadiza", "Kabiru", "Safiya", "Tanimu", "Asmau", "Bello", "Hafsat", "Nasiru"];
const LAST = ["Gidado", "Bappah", "Jauro", "Tanko", "Dauda", "Lawan", "Maigari", "Zakari", "Ahmed", "Saleh", "Bello", "Kabir", "Sani", "Hassan", "Musa", "Idris", "Umar", "Adamu", "Lawal", "Yakubu"];
const MARKERS = ["Zainab Garba", "Grace Bitrus", "Bala Haruna", "Aisha Yusuf", "Peter Danjuma", "Lami Audu", "Hamza Bako", "Rabi Shehu", "John Gyang", "Saratu Ali", "Musa Kure", "Esther Nuhu", "Yakubu Dogo", "Ladi Barde"];
const ROLES = ["Distributor", "Distributor", "Registrar", "Distributor", "Field support", "Distributor", "Distributor", "Distributor"];

export const SUP_REGISTERS = Array.from({ length: 14 }, (_, i) => {
  const teamNo = 11 + i;
  const size = 5 + (i % 4);
  return {
    id: `WR/2026-27/07/01/000${351 + i}`,
    boundary: i < 8 ? "Rishi" : "Tilden Fulani",
    team: `Team ${teamNo}`,
    event: [6, 7, 12, 13].includes(i) ? "Training" : "Distribution",
    marker: MARKERS[i],
    workers: Array.from({ length: size }, (_, j) => ({
      id: `W${teamNo}-${pad(j + 1)}`,
      name: `${FIRST[(i * 5 + j) % FIRST.length]} ${LAST[(i * 7 + j * 3) % LAST.length]}`,
      role: ROLES[j],
    })),
  };
});
export const regName = (r) => `${r.boundary}, ${r.team}`;
export const BOUNDARIES = ["Rishi", "Tilden Fulani"];
export const EVENTS = ["Distribution", "Training"];

/**
 * Days where a worker was present for one session only: a full day needs both sessions.
 * Period 2: 12 days on 9 registers (registers 3, 6, 9, 12 and 14 have none, so they are ready).
 * Period 3: 4 days so far.
 */
const MISSED = [
  [0, 8], [0, 11], [1, 9], [3, 10], [3, 13], [4, 12], [6, 9], [7, 14], [9, 8], [9, 12], [10, 11], [12, 10],
  [0, 15], [3, 16], [6, 17], [9, 17],
].map(([r, day], k) => {
  const reg = SUP_REGISTERS[r];
  return { register: reg.id, worker: reg.workers[(k * 3 + 1) % reg.workers.length].id, day, sessions: k % 2 ? [false, true] : [true, false] };
});
const missedDay = (regId, workerId, day) => MISSED.find((f) => f.register === regId && f.worker === workerId && f.day === day);

const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
function seedMark(reg, worker, day) {
  if (day > TODAY) return null;
  if (day === TODAY && reg.team === "Team 24") return null; // not marked yet today
  if (missedDay(reg.id, worker.id, day)) return "O";
  return hash(`${worker.id}-${day}`) % 9 === 0 ? "A" : "P";
}

/** "Missed a session": the day did not meet the full-day rule. */
export const markLabel = (v) => (v === "P" ? "Present" : v === "A" ? "Absent" : v === "O" ? "Missed a session" : "Not marked");

// ---- Store ----
const KEY = "attendanceNewVersionSupervisor4";
const EMPTY = { edits: [], own: {}, log: [], roster: [], status: {}, period: 2 };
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
/** The billing period picked on the home screen; every supervisor page follows it. */
export const selectedPeriod = (s) => periodOf(s.period ?? 2);

/**
 * The workers on a register now, after moves, replacements and removals.
 * Each worker carries the days they are on this register: from (first day) and until (last day, or null).
 */
export function workersOf(s, reg) {
  let list = reg.workers.map((w) => ({ ...w, from: 1, until: null, notes: [] }));
  for (const c of s.roster ?? []) {
    const end = (id, text) => {
      list = list.map((w) => (w.id === id ? { ...w, until: c.from - 1, notes: [...w.notes, text] } : w));
    };
    if (c.register === reg.id) {
      if (c.type === "move") end(c.worker.id, `Moved to ${c.toLabel} from ${DAYS[c.from - 1].date}`);
      if (c.type === "deenrol") end(c.worker.id, `Removed from ${DAYS[c.from - 1].date}`);
      if (c.type === "replace") {
        end(c.worker.id, `Replaced by ${c.newWorker.name} from ${DAYS[c.from - 1].date}`);
        list.push({ ...c.newWorker, from: c.from, until: null, notes: [`Replaces ${c.worker.name} from ${DAYS[c.from - 1].date}`] });
      }
    }
    if (c.type === "move" && c.to === reg.id) list.push({ ...c.worker, from: c.from, until: null, notes: [`Moved from ${c.fromLabel} from ${DAYS[c.from - 1].date}`] });
  }
  return list;
}

const onRegister = (worker, day) => day >= (worker.from ?? 1) && (worker.until == null || day <= worker.until);

/** Period 1 was approved before this prototype starts. */
const SEED_STATUS = { 1: { state: "approved", by: SUPERVISOR.name, at: "2026-07-01T10:20:00", sent: true } };
/** Register status for a period: review (default) or approved. Approved registers are locked. */
export const statusOf = (s, reg, period) => s.status?.[`${reg.id}|${period.k}`] ?? SEED_STATUS[period.k] ?? { state: "review" };

/** The mark that stands now: the latest edit, or the team supervisor's original mark. */
export function markOf(s, reg, worker, day) {
  if (!onRegister(worker, day)) return { value: null, original: null, edited: false, off: true };
  const edit = s.edits.find((e) => e.register === reg.id && e.worker === worker.id && e.day === day);
  return { value: edit ? edit.to : seedMark(reg, worker, day), original: seedMark(reg, worker, day), edited: !!edit, edit };
}

/** Days where a worker missed a session and the supervisor has not decided yet. */
export function waitingOf(s, reg, period) {
  if (statusOf(s, reg, period).state === "approved") return [];
  const workers = workersOf(s, reg);
  const out = [];
  for (const f of MISSED.filter((f) => f.register === reg.id && period.days.includes(f.day) && f.day <= TODAY)) {
    const w = workers.find((x) => x.id === f.worker);
    if (!w || markOf(s, reg, w, f.day).value !== "O") continue;
    out.push({ id: `${reg.id}|${w.id}|${f.day}`, reg, period, worker: w, day: f.day, sessions: f.sessions });
  }
  return out;
}

export function registerStats(s, reg, period) {
  const days = daysOf(period);
  const workers = workersOf(s, reg);
  let present = 0;
  let absent = 0;
  let payable = 0;
  let missing = 0;
  for (const w of workers)
    for (const d of days) {
      const m = markOf(s, reg, w, d.n);
      if (m.off) continue;
      if (d.n <= TODAY && !m.value) missing++;
      if (m.value === "P") {
        present++;
        payable += rateOf(w.role);
      }
      if (m.value === "A") absent++;
    }
  const waiting = waitingOf(s, reg, period).length;
  const inPeriod = (day) => period.days.includes(day);
  const changes = s.edits.filter((e) => e.register === reg.id && inPeriod(e.day)).length + (s.roster ?? []).filter((c) => c.register === reg.id && inPeriod(c.from)).length;
  const approved = statusOf(s, reg, period).state === "approved";
  const ready = !approved && period.state === "closed" && waiting === 0 && missing === 0;
  return { present, absent, payable, waiting, changes, approved, ready, workers: workers.filter((w) => days.some((d) => onRegister(w, d.n))).length };
}

/** One word for where a register stands in a period. */
export function statusLabel(st, period) {
  if (st.approved) return "Locked";
  if (st.waiting) return "Has days waiting";
  if (period.state === "running") return "In progress";
  return "Ready";
}

/** Absences on one day, across every register. */
export function absentOn(s, day) {
  let n = 0;
  for (const reg of SUP_REGISTERS) for (const w of workersOf(s, reg)) if (markOf(s, reg, w, day).value === "A") n++;
  return n;
}

/** Last period's figures, for the trend under each metric. */
export const PREVIOUS = {
  1: null,
  2: { waiting: 8, ready: 7, absent: 11, amount: 6890 },
  3: { waiting: 12, ready: 5, absent: 9, amount: 7210 },
};

const SAMPLE = (reg, worker, day) => hash(`${worker.id}-${day}`);
/** What is behind one day, session by session. */
export function evidenceOf(reg, worker, day, value) {
  const md = missedDay(reg.id, worker.id, day);
  const present = md ? md.sessions : value === "A" || !value ? [false, false] : [true, true];
  const hhmm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const sessions = SESSIONS.map((name, i) => {
    const h = hash(`${worker.id}-${day}-${i}`);
    if (!present[i]) return { name, present: false };
    const inMin = (i ? 13 * 60 + 5 : 6 * 60 + 40) + (h % 40);
    const outMin = (i ? 17 * 60 + 10 : 12 * 60 + 5) + ((h >>> 3) % 35);
    const pin = h % 13 === 0;
    const score = pin ? 60 + (h % 20) : 86 + (h % 13);
    const inside = h % 17 !== 0;
    return { name, present: true, in: hhmm(inMin), out: hhmm(outMin), face: { score, pin }, loc: { accuracy: 4 + (h % 9), inside, km: inside ? 0 : 1 + (h % 30) / 10 } };
  });
  return { sessions, rate: rateOf(worker.role), entry: `${reg.id.replace(/\D/g, "").slice(-6)}-${worker.id}-D${day}`, deliveries: present[0] ? 34 + (SAMPLE(reg, worker, day) % 48) : 0 };
}

const nowStamp = () => {
  const d = new Date();
  return `2026-07-11T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};
const audit = (rows) => attendanceActions.log(rows.map((r) => ({ user: SUPERVISOR.name, role: SUPERVISOR.role, ...r })));

export const supervisorActions = {
  setPeriod(k) {
    save({ period: Number(k) });
  },
  /** Change a day, or decide on a missed session (from "O"). */
  editMark({ reg, worker, day, from, to, reason, note }) {
    const s = get();
    const rest = s.edits.filter((e) => !(e.register === reg.id && e.worker === worker.id && e.day === day));
    const entry = { id: `ed-${Date.now().toString(36)}`, kind: from === "O" ? "decision" : "mark", register: reg.id, worker: worker.id, workerName: worker.name, day, from, to, reason, note, by: SUPERVISOR.name, at: nowStamp() };
    const edits = to === seedMark(reg, worker, day) ? rest : [...rest, entry];
    save({ edits, log: [entry, ...(s.log ?? [])] });
    audit([
      {
        action: from === "O" ? (to === "P" ? "Missed Session Accepted" : "Missed Session Rejected") : "Attendance Edited",
        register: reg.id,
        details: `${worker.name}, ${DAYS[day - 1].date}: ${from === "O" ? (to === "P" ? "accepted, counts and is paid" : "rejected, does not count") : `${markLabel(from)} to ${markLabel(to)}`}. Reason: ${reason}${note ? ` (${note})` : ""}`,
      },
    ]);
  },
  /** Move, replace or remove a worker from a day. type: move | replace | deenrol. */
  changeWorker({ reg, worker, type, from, to, newName, reason, note }) {
    const s = get();
    const target = SUP_REGISTERS.find((r) => r.id === to);
    const entry = {
      id: `ro-${Date.now().toString(36)}`,
      kind: "worker",
      register: reg.id,
      type,
      worker: { id: worker.id, name: worker.name, role: worker.role },
      workerName: worker.name,
      from,
      day: from,
      reason,
      note,
      by: SUPERVISOR.name,
      at: nowStamp(),
      ...(type === "move" && { to, toLabel: regName(target), fromLabel: regName(reg) }),
      ...(type === "replace" && { newWorker: { id: `${worker.id}-R${(s.roster ?? []).length + 1}`, name: newName, role: worker.role } }),
    };
    const what = type === "move" ? `${worker.name} moved to ${regName(target)}` : type === "replace" ? `${worker.name} replaced by ${newName}` : `${worker.name} removed`;
    save({ roster: [...(s.roster ?? []), entry] });
    audit([{ action: type === "move" ? "User Moved" : type === "replace" ? "User Replaced" : "User Removed", register: reg.id, details: `${what} from ${DAYS[from - 1].date}. Reason: ${reason}${note ? ` (${note})` : ""}` }]);
  },
  /** Approve registers for a closed period. Approved registers are locked. */
  approve(regs, period) {
    const s = get();
    const status = { ...s.status };
    for (const r of regs) status[`${r.id}|${period.k}`] = { state: "approved", by: SUPERVISOR.name, at: nowStamp() };
    save({ status });
    audit(regs.map((r) => ({ action: "Register Approved", register: r.id, details: `${regName(r)} approved for ${period.label} (${period.from} to ${period.to}).` })));
  },
  sendForPayment(regs, period) {
    const s = get();
    const status = { ...s.status };
    for (const r of regs) status[`${r.id}|${period.k}`] = { ...status[`${r.id}|${period.k}`], sent: true };
    save({ status });
    audit([{ action: "Sent for Payment", details: `${regs.length} ${regs.length === 1 ? "register" : "registers"} for ${period.label} sent for payment as one file.` }]);
  },
  checkIn(method) {
    const s = get();
    save({ own: { ...s.own, [TODAY]: { in: "07:12", method, out: null } } });
    audit([{ action: "Checked In", details: `${SUPERVISOR.name} checked in at 07:12 (${method}).` }]);
  },
  checkOut() {
    const s = get();
    save({ own: { ...s.own, [TODAY]: { ...s.own[TODAY], out: "17:45" } } });
    audit([{ action: "Checked Out", details: `${SUPERVISOR.name} checked out at 17:45.` }]);
  },
  reset() {
    save(EMPTY);
  },
};

/** All changes and decisions, newest first. */
export function changesOf(s, regId) {
  const marks = (s.log ?? []).map((e) => ({ ...e, kind: e.kind ?? (e.from === "O" ? "decision" : "mark") }));
  const people = (s.roster ?? []).map((c) => ({
    ...c,
    kind: "worker",
    day: c.from,
    workerName: c.worker.name,
    text: c.type === "move" ? `Moved to ${c.toLabel}` : c.type === "replace" ? `Replaced by ${c.newWorker.name}` : "Removed from register",
  }));
  return [...marks, ...people].filter((e) => !regId || e.register === regId || e.to === regId).sort((a, b) => b.at.localeCompare(a.at));
}

/** The supervisor's own days. Earlier periods are approved by the LGA supervisor. */
export const OWN_APPROVAL = { 1: { by: "Sani Abdullahi", at: "01 Jul 2026" }, 2: { by: "Sani Abdullahi", at: "08 Jul 2026" } };
export function ownDays(s, period = PERIOD) {
  return daysOf(period).map((d) => {
    const h = hash(`own-${d.n}`);
    const past = h % 11 === 0 ? null : { in: `0${6 + (h % 2)}:${pad(40 + (h % 20))}`, out: `17:${pad(10 + (h % 45))}`, method: h % 7 === 0 ? "PIN, face did not match" : `Face matched, ${88 + (h % 8)}%` };
    const rec = d.n < TODAY ? past : d.n === TODAY ? s.own[TODAY] ?? null : null;
    return { ...d, rec, future: d.n > TODAY };
  });
}

/** Every day waiting for a decision, in every period not yet approved. */
export const waitingAll = (s) => PERIODS.flatMap((p) => SUP_REGISTERS.flatMap((r) => waitingOf(s, r, p)));
/** Registers ready to approve, in every period that has ended. */
export const readyAll = (s) => PERIODS.filter((p) => p.state === "closed").reduce((n, p) => n + SUP_REGISTERS.filter((r) => registerStats(s, r, p).ready).length, 0);
/** Amount earned up to a day in a period, across every register. */
export function amountUpTo(s, period, lastDay) {
  let n = 0;
  for (const reg of SUP_REGISTERS) for (const w of workersOf(s, reg)) for (const d of period.days) if (d <= lastDay && markOf(s, reg, w, d).value === "P") n += rateOf(w.role);
  return n;
}
/** Absences today on one register. */
export const absentToday = (s, reg) => workersOf(s, reg).filter((w) => markOf(s, reg, w, TODAY).value === "A").length;
