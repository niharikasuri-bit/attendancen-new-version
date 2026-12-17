// Sample HRMS users for the User Management screens, plus users added by hand or by bulk upload.
// Added users are saved to localStorage under their own key.
import { useSyncExternalStore } from "react";
import { LGAS, SETTLEMENTS, STATES, WARDS } from "@/lib/boundaries";
import { attendanceActions } from "@/lib/attendance-store";

export const HRMS_ROLES = [
  { name: "Distributor", level: "Settlement" },
  { name: "Registrar", level: "Settlement" },
  { name: "Field support", level: "Settlement" },
  { name: "Health facility worker", level: "Settlement" },
  { name: "Transit post vaccinator", level: "Settlement" },
  { name: "Warehouse manager", level: "Settlement" },
  { name: "Team supervisor", level: "Ward" },
  { name: "Proximity supervisor", level: "Ward" },
  { name: "District supervisor", level: "LGA" },
  { name: "Campaign supervisor", level: "LGA" },
  { name: "National supervisor", level: "State" },
  { name: "Provincial supervisor", level: "State" },
  { name: "Dashboard viewer", level: "State" },
  { name: "Payment editor", level: "State" },
  { name: "Payment reviewer", level: "State" },
  { name: "Payment approver", level: "State" },
];
export const GENDERS = ["Female", "Male", "Other"];
export const BOUNDARIES_BY_LEVEL = { State: STATES, LGA: LGAS, Ward: WARDS, Settlement: SETTLEMENTS };
export const levelOfRole = (role) => HRMS_ROLES.find((r) => r.name === role)?.level ?? "Settlement";

const FIRST = ["Amina", "Sani", "Hauwa", "Yusuf", "Fatima", "Garba", "Rukayya", "Idris", "Bilkisu", "Usman", "Halima", "Ibrahim", "Maryam", "Aliyu", "Zainab", "Abubakar", "Hadiza", "Kabiru", "Safiya", "Tanimu", "Asmau", "Musa", "Grace", "Bala"];
const LAST = ["Gidado", "Bappah", "Jauro", "Tanko", "Dauda", "Lawan", "Maigari", "Zakari", "Ahmed", "Saleh", "Bello", "Kabir", "Sani", "Hassan", "Garba", "Idris", "Umar", "Adamu", "Lawal", "Yakubu", "Musa", "Danladi", "Bitrus", "Haruna"];
const SEED_ROLES = ["Distributor", "Distributor", "Distributor", "Registrar", "Field support", "Distributor", "Team supervisor", "Distributor", "Health facility worker", "Distributor", "Proximity supervisor", "Registrar"];

function seed() {
  return FIRST.map((first, i) => {
    const role = SEED_ROLES[i % SEED_ROLES.length];
    const level = levelOfRole(role);
    const list = BOUNDARIES_BY_LEVEL[level];
    const boundary = list[(i * 5) % list.length].name;
    return {
      id: `HRMS-${String(1040 + i)}`,
      name: `${first} ${LAST[(i * 7) % LAST.length]}`,
      mobile: `080${String(31452000 + i * 7919).slice(0, 8)}`,
      gender: i % 3 === 0 ? "Male" : "Female",
      role,
      level,
      boundary,
      active: i % 9 !== 4,
      added: `2026-07-${String(1 + (i % 20)).padStart(2, "0")}`,
      source: "HRMS",
    };
  });
}

const KEY = "attendanceNewVersionHrms";
let added = [];
let loaded = false;
const listeners = new Set();
function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    added = JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    added = [];
  }
}
let snapshot = null;
const get = () => {
  load();
  if (!snapshot) snapshot = [...added, ...seed()];
  return snapshot;
};
function save(next) {
  added = next;
  snapshot = null;
  try {
    localStorage.setItem(KEY, JSON.stringify(added));
  } catch {
    // ignore quota errors
  }
  listeners.forEach((l) => l());
}
const EMPTY = [];
export const useHrmsUsers = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), get, () => EMPTY);

const nextId = () => `HRMS-${2000 + added.length + 1}`;
const today = () => new Date().toISOString().slice(0, 10);

export const hrmsActions = {
  add(user, source = "Added manually") {
    load();
    const entry = { ...user, id: nextId(), level: levelOfRole(user.role), active: true, added: today(), source };
    save([entry, ...added]);
    attendanceActions.log([{ action: "User Added", details: `${entry.name} (${entry.role}, ${entry.boundary}) added in HRMS` }]);
    return entry;
  },
  addMany(users, fileName) {
    load();
    const stamped = users.map((u, i) => ({ ...u, id: `HRMS-${2000 + added.length + i + 1}`, level: levelOfRole(u.role), active: true, added: today(), source: "Bulk upload" }));
    save([...stamped, ...added]);
    attendanceActions.log([{ action: "Users Uploaded", details: `${stamped.length} ${stamped.length === 1 ? "user" : "users"} added in HRMS from ${fileName}` }]);
    return stamped;
  },
};

/** Columns of the bulk upload template, in order. */
export const UPLOAD_COLUMNS = ["Name", "Mobile Number", "Gender", "Role", "Boundary"];
