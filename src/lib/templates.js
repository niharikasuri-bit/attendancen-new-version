// Excel template generation, parsing and downloads for the attendance flow.
import { faceGap, oneFaceCheck } from "./face-checks";
import { attendanceActions, getRegisters, getState, mappedUsers } from "./attendance-store";

const BOUNDARY_COLUMNS = [
  { code: "NIGERIA_COUNTRY", label: "Country", width: 50 },
  { code: "NIGERIA_PROVINCE", label: "Province", width: 25 },
  { code: "NIGERIA_DISTRICT", label: "District", width: 25 },
  { code: "NIGERIA_ADMINISTRATIVEPOST", label: "Administrative Post", width: 25 },
  { code: "NIGERIA_LOCALITY", label: "Locality", width: 30 },
  { code: "NIGERIA_VILLAGE", label: "Village", width: 25 },
];

const BOUNDARY_CODE = "HCM_ADMIN_CONSOLE_BOUNDARY_CODE";
const REGISTER_ID = "HCM_ATTENDANCE_REGISTER_ID";
const REGISTER_SESSIONS = "HCM_ATTENDANCE_REGISTER_SESSIONS";
const ROW_ID = "HCM_ADMIN_CONSOLE____ROW_ID";

const BOUNDARY_LEVEL = "HCM_ATTENDANCE_REGISTER_BOUNDARY_LEVEL";
const BOUNDARY_NAME = "HCM_ATTENDANCE_REGISTER_BOUNDARY_NAME";

// One row per register: the boundary level chosen in the stepper, then the area's name.
const REGISTER_COLUMNS = [
  { code: BOUNDARY_LEVEL, label: "Boundary Level", width: 20 },
  { code: BOUNDARY_NAME, label: "Boundary Name", width: 30 },
  { code: BOUNDARY_CODE, label: "Service Boundary Code", width: 30, hidden: true },
  { code: REGISTER_ID, label: "Register ID", width: 40 },
  { code: REGISTER_SESSIONS, label: "Sessions", width: 20 },
];

const BOUNDARY_DATA_COLUMNS = [
  ...BOUNDARY_COLUMNS,
  { code: BOUNDARY_CODE, label: "Service Boundary Code", width: 80, hidden: true },
  { code: ROW_ID, label: "", width: 8, hidden: true },
];

const USER = {
  workerId: "HCM_ADMIN_CONSOLE_USER_WORKER_ID",
  name: "HCM_ADMIN_CONSOLE_USER_NAME",
  username: "UserName",
  roles: [1, 2, 3, 4, 5].map((n) => `HCM_ADMIN_CONSOLE_USER_ROLE_MULTISELECT_${n}`),
  boundary: "HCM_ADMIN_CONSOLE_BOUNDARY_NAME",
  boundaryCode: "HCM_ADMIN_CONSOLE_BOUNDARY_CODE_MANDATORY",
  enrollment: "HCM_ATTENDANCE_ATTENDEE_ENROLLMENT_DATE",
  deenrollment: "HCM_ATTENDANCE_ATTENDEE_DEENROLLMENT_DATE",
  teamCode: "HCM_ATTENDANCE_ATTENDEE_TEAM_CODE",
  event: "HCM_ATTENDANCE_REGISTER_EVENT",
};

// Like the register template: the register, its event and the boundary come first, then the user.
const userColumns = (withTeamCode) => [
  { code: REGISTER_ID, label: "Register ID", width: 22 },
  { code: USER.event, label: "Event", width: 40 },
  { code: USER.boundary, label: "Boundary Level", guideLabel: "Boundary", width: 30 },
  { code: USER.boundaryCode, label: "Boundary Code", width: 64, hidden: true },
  { code: USER.workerId, label: "User ID", width: 30 },
  { code: USER.name, label: "Name", width: 25 },
  { code: USER.username, label: "Username", width: 20 },
  ...USER.roles.map((code, i) => ({ code, label: `User Role ${i + 1}`, width: i === 0 ? 50 : 20 })),
  { code: USER.enrollment, label: "Enrollment Date", width: 20 },
  { code: USER.deenrollment, label: "De-enrollment Date", width: 20 },
  ...(withTeamCode ? [{ code: USER.teamCode, label: "Team Code", width: 15 }] : []),
  { code: ROW_ID, label: "", width: 8, hidden: true },
];

const USER_SHEETS = [
  { name: "Frontline Workers", teamCode: true, perRegister: 3, roles: ["DISTRIBUTOR", "FIELD_SUPPORT"] },
  { name: "Attendance Markers", teamCode: false, perRegister: 1, roles: ["WAREHOUSE_MANAGER", "TEAM_SUPERVISOR"] },
  { name: "Attendance Approvers", teamCode: false, perRegister: 1, roles: ["CAMPAIGN_SUPERVISOR"] },
];

const ROLE_OPTIONS = [
  "DISTRIBUTOR", "TRANSIT_POST_VACCINATOR", "REGISTRAR", "HEALTH_FACILITY_WORKER",
  "WAREHOUSE_MANAGER", "NATIONAL_SUPERVISOR", "DISTRICT_SUPERVISOR", "TEAM_SUPERVISOR",
  "PROVINCIAL_SUPERVISOR", "DASHBOARD_VIEWER", "PROXIMITY_SUPERVISOR", "CAMPAIGN_SUPERVISOR",
  "PAYMENT_EDITOR", "PAYMENT_REVIEWER", "PAYMENT_APPROVER", "FIELD_SUPPORT",
];

function registerInstructions({ levels, frequency, sessions }) {
  const chosen = [
    levels.length ? `Boundary levels: ${levels.join(", ")}` : null,
    frequency ? `Attendance: ${frequency} (Sessions = ${sessions})` : null,
  ].filter(Boolean);
  return [
    "Instructions for filling the Attendance Register template:",
    ...(chosen.length ? ["", "Your selections:", ...chosen.map((c) => `• ${c}`)] : []),
    "",
    "1. Boundary Level and Boundary Name are filled in from your selections, one row for each register",
    "2. Each register gets a new Register ID (BILL followed by 8 digits). You can edit it if needed.",
    "3. Ensure all Register IDs are unique",
    `4. Sessions is pre-filled with ${sessions} for every register. Change it per row if a register needs a different number.`,
    "5. Upload the completed file back to the system",
    "",
    "Note: Projects must be created before generating attendance registers.",
  ].join("\n");
}

const SAMPLE_BOUNDARY_PATH = ["Nigeria", "Plateau", "Kanam", "Dengi", "pl Dengi Primary Health Centre"];

const SAMPLE_VILLAGES = [
  { village: "ANGWAN GARKUWA", code: "NIGERIA_NI_09_14_18_01_64_ANGWAN_GARKUWA" },
  { village: "MAKABARTA A com 01", code: "NIGERIA_NI_09_14_18_01_63_MAKABARTA_A_COM_01" },
  { village: "GENERAL HOSPITAL AREA", code: "NIGERIA_NI_09_14_18_01_62_GENERAL_HOSPITAL_AREA" },
];

// Sample areas for each boundary level (counts match the stepper: 1 state, 6 LGAs, 14 wards, 96 settlements).
const SAMPLE_WARDS = [
  "Dengi", "Garga", "Jarmai", "Kantana", "Bashar", "Lamba", "Chip",
  "Kerang", "Doemak", "Kurgwi", "Gindiri", "Ampang", "Jarawa", "Tudun Wada",
];
export const SAMPLE_AREAS = {
  State: ["Plateau"],
  LGA: ["Kanam", "Wase", "Pankshin", "Shendam", "Mangu", "Jos North"],
  Ward: SAMPLE_WARDS,
  Settlement: Array.from({ length: 96 }, (_, i) => `${SAMPLE_WARDS[i % SAMPLE_WARDS.length]} Settlement ${Math.floor(i / SAMPLE_WARDS.length) + 1}`),
};
const boundaryCodeFor = (level, name) => `NIGERIA_${level}_${name}`.toUpperCase().replace(/[^A-Z0-9]+/g, "_");

/** One { level, name, code } per register, for the levels chosen (in stepper order). */
function registerAreas(levels) {
  const chosen = Object.keys(SAMPLE_AREAS).filter((l) => levels.includes(l));
  return (chosen.length ? chosen : ["Settlement"]).flatMap((level) =>
    SAMPLE_AREAS[level].map((name) => ({ level, name, code: boundaryCodeFor(level, name) })),
  );
}

const SAMPLE_NAMES = [
  "Dwight", "Oscar", "Kevin", "Pam", "Michael", "Jim", "Angela", "Stanley", "Phyllis", "Andy",
  "Erin", "Toby", "Kelly", "Ryan", "Creed", "Meredith", "Darryl", "Holly", "Gabe", "Nellie",
];

const SAMPLE_ENROLLMENT_DATE = new Date(Date.UTC(2026, 7, 28));
const VALIDATION_LAST_ROW = 5002;

/** Excel column letter for a zero-based index (A, B, C…). */
export const columnLetter = (index) => String.fromCharCode(65 + index);

export const cellValue = (cell) => (typeof cell === "object" && cell && !(cell instanceof Date) && "value" in cell ? cell.value : cell);

/** Display text for a template cell; dates as dd/mm/yyyy. */
export function formatCell(cell) {
  const v = cellValue(cell);
  if (v == null) return "";
  if (v instanceof Date) {
    return `${String(v.getUTCDate()).padStart(2, "0")}/${String(v.getUTCMonth() + 1).padStart(2, "0")}/${v.getUTCFullYear()}`;
  }
  return String(v);
}

function toSheet(def) {
  const bold = (value) => (value ? { value, fontWeight: "bold" } : null);
  return {
    sheet: def.name,
    data: [
      def.columns.map((c) => bold(c.code)),
      def.columns.map((c) => (c.wrap ? { value: c.label, wrap: true, height: 170 } : bold(c.label))),
      ...def.rows,
    ],
    columns: def.columns.map((c) => ({ width: c.width ?? 20 })),
    stickyRowsCount: 2,
  };
}

const xmlText = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
/** "2026-07-01" as an Excel date number (days since 30 Dec 1899). */
const excelSerial = (iso) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000);

/** Post-processes the xlsx XML: hides the code row, hidden columns, and adds dropdown validations. */
async function patchWorkbook(blob, sheets) {
  const { unzipSync, zipSync, strFromU8, strToU8 } = await import("fflate");
  const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  sheets.forEach((def, i) => {
    const path = `xl/worksheets/sheet${i + 1}.xml`;
    const file = files[path];
    if (!file) return;
    let xml = strFromU8(file).replace('<row r="1">', '<row r="1" hidden="1">');
    def.columns.forEach((c, ci) => {
      if (c.hidden) {
        xml = xml.replace(`<col min="${ci + 1}" max="${ci + 1}" `, `<col min="${ci + 1}" max="${ci + 1}" hidden="1" `);
      }
    });
    if (def.lists?.length) {
      const validations = def.lists
        .map(({ columns, options, rows, between, message }) => {
          // `rows` (data row indexes) limits the rule to those cells; otherwise it covers the whole column.
          const sqref = columns
            .map((code) => columnLetter(def.columns.findIndex((c) => c.code === code)))
            .flatMap((col) => (rows ? rows.map((r) => `${col}${r + 3}`) : [`${col}3:${col}${VALIDATION_LAST_ROW}`]))
            .join(" ");
          // A date range: Excel refuses any date outside it and shows the message.
          if (between) {
            const text = xmlText(message);
            return `<dataValidation type="date" operator="between" allowBlank="1" showInputMessage="1" showErrorMessage="1" errorTitle="Date outside the event" error="${text}" promptTitle="Enrollment Date" prompt="${text}" sqref="${sqref}"><formula1>${excelSerial(between[0])}</formula1><formula2>${excelSerial(between[1])}</formula2></dataValidation>`;
          }
          return `<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${sqref}"><formula1>"${options.join(",")}"</formula1></dataValidation>`;
        })
        .join("");
      xml = xml.replace("</sheetData>", `</sheetData><dataValidations count="${def.lists.length}">${validations}</dataValidations>`);
    }
    files[path] = strToU8(xml);
  });
  return new Blob([zipSync(files)], { type: blob.type });
}

/** Builds the .xlsx for a workbook definition. */
export async function workbookBlob({ sheets }) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  return patchWorkbook(await writeXlsxFile(sheets.map(toSheet)).toBlob(), sheets);
}

/** The generated workbook as a File, so it can be uploaded as-is. */
export async function workbookFile(def) {
  const blob = await workbookBlob(def);
  return new File([blob], def.fileName, { type: blob.type });
}

/** Builds and downloads a workbook definition ({ fileName, sheets, audit }). */
export async function downloadWorkbook(def) {
  saveBlob(await workbookBlob(def), def.fileName);
  if (def.audit) attendanceActions.log([def.audit]);
}

function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/**
 * Reads an uploaded template. For each sheet, finds the code header row containing all
 * `requiredCodes`, and returns row accessors: get(code) and label(code).
 */
async function readTemplate(file, requiredCodes) {
  if (!/\.xlsx$/i.test(file.name)) {
    throw new Error("Please upload the .xlsx template downloaded from this page.");
  }
  const { default: readXlsxFile } = await import("read-excel-file/browser");
  let workbook;
  try {
    workbook = await readXlsxFile(file);
  } catch {
    throw new Error("This file couldn't be read. Please upload the downloaded .xlsx template.");
  }
  const text = (v) => (v == null ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v).trim());
  const sheets = [];
  for (const { sheet: sheetName, data } of workbook) {
    const headerIndex = data.findIndex((row) => requiredCodes.every((code) => row.some((cell) => text(cell) === code)));
    if (headerIndex < 0) continue;
    const codes = (data[headerIndex] ?? []).map(text);
    const labels = (data[headerIndex + 1] ?? []).map(text);
    const col = (code) => codes.indexOf(code);
    sheets.push(
      data
        .slice(headerIndex + 2)
        .filter((row) => row.some((cell) => text(cell)))
        .map((row) => ({
          get: (code) => (col(code) < 0 ? "" : text(row[col(code)])),
          label: (code) => labels[col(code)] ?? code,
          sheet: sheetName,
        })),
    );
  }
  if (!sheets.length) throw new Error("This doesn't look like the template from this page. Please download it and try again.");
  if (!sheets.some((rows) => rows.length)) throw new Error("The template has no rows. Fill it in and upload it again.");
  return sheets;
}

const sessionsPerDay = (frequency) => (frequency === "Twice a day" ? 2 : 1);

/* ---------- Attendance register template ---------- */

// What each register column expects, keyed by its header label.
export const REGISTER_COLUMN_GUIDE = {
  "Boundary Level": { required: true, help: "The boundary level you chose for this register." },
  "Boundary Name": { required: true, help: "The area this register is for." },
  "Register ID": {
    required: false,
    help: "Auto-filled from the boundary. Must be unique.",
  },
  Sessions: { required: false, help: "Attendance sessions per day (1 or 2). Pre-filled." },
};

export const REGISTER_COLUMN_GROUPS = [
  { pattern: /^(Boundary Level|(State|LGA|Ward|Settlement)( – .+)?)$/, label: "Where", help: "From your setup: the boundary of this register." },
  { pattern: /^(Event|Dates)$/, label: "Event", help: "From your setup." },
  { pattern: / · (Check-in|Check-out)$/, label: "Check-in, Check-out", tone: "marking", help: "Empty now. Filled during the event, within the session times shown above." },
  { pattern: /( · (Face|Sign)|^Total hours|^Day attendance)$/, label: "Face, Sign, Total hours, Day attendance", tone: "marking", help: "Empty now. Filled during the event. Day attendance follows the rule shown under it." },
  {
    pattern: /^(Country|Province|District|Administrative Post|Locality|Village)$/,
    label: "Boundary (Country → Village)",
    required: true,
    help: "From Country down to the register's level.",
  },
];


// Fresh Register IDs ("BILL 16273678", ...) following the highest one in use, so a generated
// template always creates new registers (with no users) instead of matching existing ones.
function nextRegisterIds(count) {
  const numbers = getRegisters(getState()).map((r) => Number(/^BILL (\d{8})$/.exec(r.name)?.[1]) || 0);
  const start = Math.max(16273672, ...numbers) + 1;
  return Array.from({ length: count }, (_, i) => `BILL ${start + i}`);
}

/* ---------- Event tabs: one sheet per event picked on the Customize page ---------- */

const LEVEL_ORDER = ["State", "LGA", "Ward", "Settlement"];
const SESSION_CODE = (i, part) => `HCM_ATTENDANCE_SESSION_${i + 1}_${part}`;
const TOTAL_HOURS = "HCM_ATTENDANCE_TOTAL_HOURS";
const DAY_STATUS = "HCM_ATTENDANCE_DAY_STATUS";

/** How the day's attendance follows from the sessions, using the Frequency step's "How is a two-session day counted?". */
function dayRule(setup) {
  const recorded = setup.sessions.length;
  if (recorded < 2) return "Present when the session is marked, otherwise Absent";
  // New wording and the wording saved before it.
  if (["Full day if either session is attended", "Either session counts as a full day"].includes(setup.fullDay)) return "Present when either session is marked, otherwise Absent";
  if (["Half day for each session attended", "Each session is half a day"].includes(setup.fullDay)) return "Half day for one session, Present for both, otherwise Absent";
  return "Present only when both sessions are marked, otherwise Absent";
}

/** The area's chain of parents, e.g. { State, LGA, Ward, Settlement } for a settlement. */
function areaChain(level, name) {
  const chain = { State: SAMPLE_AREAS.State[0] };
  let ward = level === "Ward" ? name : level === "Settlement" ? name.replace(/ Settlement \d+$/, "") : null;
  if (ward) {
    chain.LGA = SAMPLE_AREAS.LGA[SAMPLE_WARDS.indexOf(ward) % SAMPLE_AREAS.LGA.length];
    chain.Ward = ward;
  }
  if (level === "LGA") chain.LGA = name;
  if (level === "Settlement") chain.Settlement = name;
  return chain;
}

/** Registers for one event: each boundary at each picked level where a role taking part works. */
function eventAreas(setup) {
  // Boundaries picked on the Boundaries step: one register per picked boundary, at the levels whose roles take attendance.
  const picks = setup.areas && LEVEL_ORDER.filter((l) => (setup.areas[l] ?? []).length);
  if (picks?.length) {
    const working = new Set(setup.roleLevels?.length ? setup.roleLevels : picks);
    const used = picks.filter((l) => working.has(l));
    return (used.length ? used : picks.slice(-1)).flatMap((level) =>
      setup.areas[level].map((name) => ({ level, name, path: name, code: boundaryCodeFor(level, name) })),
    );
  }
  const levels = LEVEL_ORDER.filter((l) => setup.levels.includes(l));
  const lowest = levels.at(-1);
  const working = new Set(setup.roleLevels ?? levels);
  return levels
    .filter((l) => working.has(l))
    .flatMap((level) =>
      (setup.scope === "some" && level === lowest ? setup.some : SAMPLE_AREAS[level]).map((name) => {
        const chain = areaChain(level, name);
        const path = levels.slice(0, levels.indexOf(level) + 1).map((l) => chain[l]).filter(Boolean).join(" – ");
        return { level, name, path, code: boundaryCodeFor(level, name) };
      }),
    );
}

const shortDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });
const eventDates = (e) => (e.from === e.to ? shortDate(e.from) : `${shortDate(e.from)} to ${shortDate(e.to)}`);

/** Who records check-out, as shown under the Check-out column. */
const recorderNote = (recorder) =>
  recorder === "No one" ? "No one records it; check-in closing time is used" : recorder ? `Recorded by ${recorder}` : undefined;
const rolesLine = (setup) => (setup.roles?.length ? `Attendance taken for: ${setup.roles.join(", ")}` : "");

function eventColumns(event) {
  const { setup } = event;
  return [
    { code: REGISTER_ID, label: "Register ID", width: 22, group: "Register" },
    { code: BOUNDARY_LEVEL, label: "Boundary Level", width: 16, group: "Where" },
    { code: BOUNDARY_NAME, label: "Boundary Name", width: 26, group: "Where" },
    ...setup.sessions.flatMap((x, i) => {
      // The session always stays in the template; with check-in off it just has no Check-in or Check-out column.
      const group = `${x.name}${x.checkIn !== false && x.opens && x.closes ? ` · ${x.opens} to ${x.closes}` : ""}`;
      return [
        ...(x.checkIn !== false ? [{ code: SESSION_CODE(i, "CHECK_IN"), label: `${x.name} · Check-in`, width: 14, group }] : []),
        ...(x.checkIn !== false && x.checkOut !== false ? [{ code: SESSION_CODE(i, "CHECK_OUT"), label: `${x.name} · Check-out`, note: recorderNote(x.recorder), width: 14, group }] : []),
        ...(setup.face ? [{ code: SESSION_CODE(i, "FACE"), label: `${x.name} · Face`, note: "accuracy, PIN fallback, successful attempts", width: 30, group }] : []),
        ...(setup.sign ? [{ code: SESSION_CODE(i, "SIGN"), label: `${x.name} · Sign`, width: 12, group }] : []),
      ];
    }),
    ...(setup.sessions.some((x) => x.checkIn !== false && x.checkOut !== false) ? [{ code: TOTAL_HOURS, label: "Total hours", width: 14, group: "Day" }] : []),
    { code: DAY_STATUS, label: "Day attendance", note: dayRule(setup), width: 22, group: "Day" },
    { code: BOUNDARY_CODE, label: "Service Boundary Code", width: 30, hidden: true },
    { code: REGISTER_SESSIONS, label: "Sessions", width: 10, hidden: true },
  ];
}

function eventInstructions(events) {
  return [
    "Instructions for filling the Attendance Register template:",
    "",
    "Your events:",
    ...events.flatMap((e) => [
      `• ${e.name}: ${eventDates(e)} · ${e.setup.sessions.length} ${e.setup.sessions.length === 1 ? "session" : "sessions"}`,
      ...(e.setup.roles?.length ? [`   ${rolesLine(e.setup)}`] : []),
      ...e.setup.sessions.flatMap((x) =>
        x.checkIn !== false && x.checkOut !== false && x.recorder ? [`   ${x.name} check-out: ${recorderNote(x.recorder)}`] : [],
      ),
      ...(e.setup.face && e.setup.faceMatch
        ? [`   Face check: ${e.setup.faceMatch}% match, ${oneFaceCheck(e.setup) ? `once a day at ${e.setup.faceFrom}` : `${e.setup.faceChecks} times a day from ${e.setup.faceFrom} to ${e.setup.faceTo}, every ${faceGap(e.setup) ?? "—"}`}. If the face does not match, the PIN can be used.`]
        : []),
      ...(e.setup.sessions.length > 1 && e.setup.fullDay ? [`   How a two-session day is counted: ${e.setup.fullDay}`] : []),
      `   Day attendance: ${dayRule(e.setup)}`,
    ]),
    "",
    "1. There is one tab for each event, with one row for each register.",
    "2. The boundary column is filled in from your setup and cannot be changed.",
    "3. Each register gets a new Register ID (BILL followed by 8 digits). You can edit it if needed. Register IDs must be unique.",
    "   To make one register cover a group of boundaries, give those rows the same Register ID on that tab.",
    "   A Register ID can only be used on one tab, because each tab is an event.",
    "4. Check-in, Check-out, Face, Sign, Total hours and Day attendance are empty now. They are filled during the event, within the session times shown above each session.",
    "5. Upload the file back to the system to create the registers.",
  ].join("\n");
}

/** "LGA – Ward": the event's picked levels from the broadest down to `level`. */
function levelPath(setup, level) {
  const used = LEVEL_ORDER.filter((l) => (setup.areas?.[l] ?? []).length || (!setup.areas && setup.levels?.includes(l)));
  const path = used.slice(0, used.indexOf(level) + 1);
  return path.length ? path.join(" – ") : level;
}

function buildEventTemplate(events) {
  const areasByEvent = events.map((e) => eventAreas(e.setup));
  const total = areasByEvent.reduce((n, a) => n + a.length, 0);
  const ids = nextRegisterIds(total);
  let next = 0;
  return {
    fileName: "Attendance_Register_Template.xlsx",
    audit: {
      action: "Template Downloaded",
      details: `Attendance register template downloaded · ${total} registers · ${events.length} ${events.length === 1 ? "event" : "events"}`,
    },
    sheets: [
      {
        name: "Instructions",
        guide: true,
        columns: [{ code: "HCM_ATTENDANCE_REGISTER_README_INSTRUCTIONS", label: eventInstructions(events), width: 100, wrap: true }],
        rows: [],
      },
      ...events.map((e, ei) => {
        const columns = eventColumns(e);
        return {
          name: e.name.slice(0, 31),
          // Shown in the preview: the event's dates beside its tab, and whose attendance it takes above the table.
          tabNote: eventDates(e),
          caption: rolesLine(e.setup),
          columns,
          rows: areasByEvent[ei].map((a) => {
            const row = columns.map(() => null);
            const put = (code, v) => (row[columns.findIndex((c) => c.code === code)] = v);
            put(REGISTER_ID, ids[next++]);
            put(BOUNDARY_NAME, a.name);
            // The levels picked down to this register level, broadest first: "LGA – Ward".
            put(BOUNDARY_LEVEL, levelPath(e.setup, a.level));
            put(BOUNDARY_CODE, a.code);
            put(REGISTER_SESSIONS, e.setup.sessions.length);
            return row;
          }),
        };
      }),
    ],
  };
}

export function buildRegisterTemplate() {
  const { templateLevels, templateFrequency, templateEvents } = getState();
  if (templateEvents?.length) return buildEventTemplate(templateEvents);
  const sessions = sessionsPerDay(templateFrequency);
  const areas = registerAreas(templateLevels);
  const registerIds = nextRegisterIds(areas.length);
  return {
    fileName: "Attendance_Register_Template.xlsx",
    audit: {
      action: "Template Downloaded",
      details: `Attendance register template downloaded · ${areas.length} registers · ${sessions} ${sessions === 1 ? "session" : "sessions"} a day`,
    },
    sheets: [
      {
        name: "Instructions",
        guide: true,
        columns: [{ code: "HCM_ATTENDANCE_REGISTER_README_INSTRUCTIONS", label: registerInstructions({ levels: templateLevels, frequency: templateFrequency, sessions }), width: 100, wrap: true }],
        rows: [],
      },
      {
        name: "Attendance Registers",
        columns: REGISTER_COLUMNS,
        rows: areas.map((a, i) => [a.level, a.name, a.code, registerIds[i], sessions]),
      },
      {
        name: "Boundary Data",
        reference: true,
        columns: BOUNDARY_DATA_COLUMNS,
        rows: SAMPLE_VILLAGES.map((v) => [...SAMPLE_BOUNDARY_PATH, v.village, v.code, crypto.randomUUID()]),
      },
    ],
  };
}

export const downloadRegisterTemplate = () => downloadWorkbook(buildRegisterTemplate());

async function parseRegisterTemplate(file) {
  const rows = (await readTemplate(file, [REGISTER_ID, BOUNDARY_CODE])).flat();
  // Each event tab carries the customized template answers for that event, so the register keeps them.
  const events = getState().templateEvents ?? [];
  const eventOf = (sheet) => events.find((e) => e.name.slice(0, 31) === sheet);
  const registers = [];
  for (const row of rows) {
    // Older files have one column per level (Country → Village) instead of Boundary Level + Name.
    const filled = BOUNDARY_COLUMNS.filter((c) => row.get(c.code));
    const deepest = filled[filled.length - 1];
    // "LGA – Ward" in the file: the register level is the last one.
    const level = row.get(BOUNDARY_LEVEL).split(/\s*[–-]\s*/).pop();
    const areaName = row.get(BOUNDARY_NAME) || (deepest ? row.get(deepest.code) : "");
    const name = row.get(REGISTER_ID) || row.get(BOUNDARY_CODE) || areaName;
    if (!name) continue;
    const sessions = Number(row.get(REGISTER_SESSIONS)) || 1;
    registers.push({
      sheet: row.sheet,
      name,
      boundary: level || filled.map((c) => row.label(c.code)).join(", "),
      boundaryName: areaName,
      boundaryCode: row.get(BOUNDARY_CODE),
      frequency: sessions === 1 ? "Once" : sessions === 2 ? "Twice" : `${sessions} sessions`,
      officer: "",
      ...(() => {
        const e = eventOf(row.sheet);
        if (!e) return {};
        const { face, sign, roles = [], sessions: list = [] } = e.setup;
        return {
          event: e.name,
          eventFrom: e.from,
          eventTo: e.to,
          template: {
            face: face !== false,
            sign: sign !== false,
            roles,
            sessions: list.map(({ checkIn = true, opens = "", closes = "", checkOut = true, recorder = "" }) => ({ checkIn, opens, closes, checkOut, recorder })),
          },
        };
      })(),
    });
  }
  if (!registers.length) throw new Error("Every row needs a boundary or a Register ID.");
  // Rows that share a Register ID on one tab are one register covering that group of boundaries.
  // Each tab is an event and a register belongs to one event, so the same ID on two tabs is refused.
  const byName = new Map();
  for (const r of registers) {
    const g = byName.get(r.name);
    if (!g) { byName.set(r.name, { ...r }); continue; }
    if (g.sheet !== r.sheet) {
      throw new Error(`Register ID ${r.name} is used in ${g.event ?? g.sheet} and ${r.event ?? r.sheet}. Each register belongs to one event, so give it a different Register ID on one of these tabs.`);
    }
    const join = (a, b) => [...new Set([a, b].flatMap((v) => (v || "").split(",").map((x) => x.trim())).filter(Boolean))].join(", ");
    g.boundary = join(g.boundary, r.boundary);
    g.boundaryName = join(g.boundaryName, r.boundaryName);
    g.boundaryCode = join(g.boundaryCode, r.boundaryCode);
  }
  return [...byName.values()].map(({ sheet, ...r }) => r);
}

/** Checks an uploaded register file without saving. Returns { created, updated } counts. */
export async function checkRegisterTemplate(file) {
  const names = [...new Set((await parseRegisterTemplate(file)).map((r) => r.name))];
  const existing = new Set(getRegisters(getState()).map((r) => r.name));
  const updated = names.filter((n) => existing.has(n)).length;
  return { created: names.length - updated, updated };
}

/** Parses an uploaded register template and adds/updates registers. */
export async function uploadRegisterTemplate(file) {
  const registers = await parseRegisterTemplate(file);
  const results = attendanceActions.addRegisters(registers);
  attendanceActions.log(
    results.map(({ created }, i) => {
      const r = registers[i];
      return created
        ? {
            action: "Register Generated",
            register: r.name,
            details: `Created from ${file.name} · Boundary: ${r.boundaryName || r.boundary} · Attendance ${r.frequency.toLowerCase()} a day`,
          }
        : { action: "Register Edited", register: r.name, details: `Updated from re-uploaded ${file.name}` };
    }),
  );
  const created = results.filter((r) => r.created).length;
  return { created, updated: results.length - created };
}

/* ---------- User mapping template ---------- */

// What each user mapping column expects, keyed by its header label.
export const USER_COLUMN_GUIDE = {
  "User ID": { required: false, help: "Worker ID. Used to update the user later." },
  Name: { required: true, help: "Full name of the user." },
  Username: { required: false, help: "Mobile app login." },
  Boundary: { required: true, help: "Where the user works. Pre-filled, or pick one from the list when the register covers a group of boundaries." },
  "Register ID": { required: true, help: "Must match one of your selected registers." },
  Event: { required: false, help: "The register's event and when it runs. Filled in for you; don't change it." },
  "Enrollment Date": { required: true, help: "Date the user joins (dd/mm/yyyy). Pre-filled from your choice; change it for users who start later. It must fall within the event dates shown in the Event column." },
  "De-enrollment Date": { required: false, help: "Date the user leaves. Blank if none." },
  "Team Code": { required: false, help: "Optional. Users with the same code are in the same team." },
};

// Columns collapsed into a single guide row.
export const USER_COLUMN_GROUPS = [
  {
    pattern: /^User Role \d$/,
    label: "User Role 1–5",
    required: true,
    // Only the first role column is required; roles 2–5 are optional.
    requiredColumns: ["User Role 1"],
    help: "Pick from the list. Role 1 is a must.",
  },
];


/**
 * One entry per visible column of a sheet (grouped columns collapse into one), with its
 * Excel letter range, guidance, and an example taken from the first sample row.
 */
export function describeColumns(sheet, guide = USER_COLUMN_GUIDE, groups = USER_COLUMN_GROUPS) {
  const sample = sheet.rows[0] ?? [];
  const out = [];
  sheet.columns.forEach((col, index) => {
    if (col.hidden) return;
    const group = groups.find((g) => g.pattern.test(col.label));
    const existing = group && out.find((r) => r.key === group.label);
    if (existing) {
      existing.last = index;
      return;
    }
    const info = group ?? guide[col.guideLabel ?? col.label] ?? {};
    out.push({
      key: group ? group.label : col.code,
      label: group ? group.label : col.label,
      first: index,
      last: index,
      required: !!info.required,
      help: info.help ?? "",
      example: formatCell(sample[index] ?? null),
    });
  });
  return out.map((c) => ({ ...c, letters: c.first === c.last ? columnLetter(c.first) : `${columnLetter(c.first)}–${columnLetter(c.last)}` }));
}

function mappingRegisters() {
  const s = getState();
  const all = getRegisters(s);
  const selected = all.filter((r) => s.mappingIds.includes(r.id));
  return selected.length ? selected : all.slice(0, 2);
}

/** Role names picked in the register template ("Team supervisor") as role codes ("TEAM_SUPERVISOR"). */
const roleCode = (name) => name.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
/** Roles the attendee tab offers: only those picked for the selected registers' events; the full list if none were picked. */
function attendeeRoles(registers) {
  const picked = new Set(registers.flatMap((r) => r.template?.roles ?? []).map(roleCode));
  // Only real system roles go in the dropdown, kept in the system's order.
  const valid = ROLE_OPTIONS.filter((role) => picked.has(role));
  return valid.length ? valid : ROLE_OPTIONS;
}

const SAME_DATE = "Same date for all users";
const fmtDay = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dateCell = (iso) => ({ value: new Date(`${iso}T00:00:00Z`), type: Date, format: "dd/mm/yyyy" });

export function buildUserMappingTemplate() {
  const registers = mappingRegisters();
  // Dates chosen in the stepper; a different date per user leaves the column blank to fill in Excel.
  const options = getState().mappingOptions;
  // Every row is pre-filled with the date chosen for its register's event (else the one date chosen, else
  // the event's start date); admins change it for users who start later. Older "date per user" choices stay blank.
  const enrollmentCellFor = (reg) => {
    if (options?.enrollment === "Different date for each user") return null;
    if (options?.eventModes?.[reg?.event] === "Different date for each user") return null;
    const iso = options?.eventDates?.[reg?.event] || options?.enrollmentDate || reg?.eventFrom;
    return iso ? dateCell(iso) : { value: SAMPLE_ENROLLMENT_DATE, type: Date, format: "dd/mm/yyyy" };
  };
  // Enrollment dates must fall within the row's event: Excel blocks any other date.
  const dateLists = (rowRegs) =>
    [...new Set(rowRegs.map((r) => r?.event).filter(Boolean))].flatMap((event) => {
      const reg = rowRegs.find((r) => r?.event === event);
      if (!reg.eventFrom || !reg.eventTo) return [];
      return [{
        columns: [USER.enrollment],
        rows: rowRegs.flatMap((r, i) => (r?.event === event ? [i] : [])),
        between: [reg.eventFrom, reg.eventTo],
        message: `${event} runs from ${fmtDay(reg.eventFrom)} to ${fmtDay(reg.eventTo)}. Enter a date in that range.`,
      }];
    });
  // A register covering a group of boundaries: each user works in one of them, so the cell is left
  // blank with a dropdown of that group's boundaries.
  const groupOf = (reg) => (reg?.boundaryName ?? "").split(",").map((b) => b.trim()).filter(Boolean);
  const grouped = (reg) => groupOf(reg).length > 1;
  const boundaryCells = (reg, fallback) =>
    grouped(reg) ? [null, null] : [reg?.boundaryName || fallback?.village || null, reg?.boundaryCode || fallback?.code || null];
  const boundaryLists = (rowRegs) =>
    [...new Set(rowRegs.filter(grouped))].map((reg) => ({
      columns: [USER.boundary],
      options: groupOf(reg),
      rows: rowRegs.flatMap((r, i) => (r === reg ? [i] : [])),
    }));
  // Read-only: the register's event and its dates, greyed out so nobody edits it (the upload ignores it).
  const eventCell = (reg) =>
    reg?.event
      ? { value: reg.eventFrom && reg.eventTo ? `${reg.event} (${fmtDay(reg.eventFrom)} to ${fmtDay(reg.eventTo)})` : reg.event, backgroundColor: "#EEEEEE" }
      : null;
  const deenrollmentCell = options?.deenrollment === SAME_DATE && options.deenrollmentDate ? dateCell(options.deenrollmentDate) : null;
  let n = 0;
  // Users picked on View Register go into the template as they are, each on their type's tab.
  const picked = getState().mappingUsers ?? [];
  const eventRoles = attendeeRoles(registers);
  // Team Code is only on the Frontline Workers tab. It is always there, and can be left blank.
  const teamOn = (sheet) => sheet.teamCode;
  const columnsFor = (sheet) => userColumns(teamOn(sheet));
  // Attendees can only have the roles whose attendance this template takes; markers and approvers keep the full list.
  const rolesFor = (sheet) => (sheet.teamCode ? eventRoles : ROLE_OPTIONS);
  const sampleRoles = (sheet) => (sheet.teamCode && eventRoles !== ROLE_OPTIONS ? eventRoles : sheet.roles);
  const dataSheets = USER_SHEETS.map((sheet) => {
    const rows = [];
    if (picked.length) {
      const reg = registers[0];
      const rowRegs = [];
      picked
        .filter((u) => `${u.type}s` === sheet.name)
        .forEach((u) =>
          rowRegs.push(reg) && rows.push([
            reg?.name ?? null,
            eventCell(reg),
            ...(grouped(reg) ? [null, null] : [reg?.boundaryName ?? null, reg?.boundaryCode ?? null]),
            u.workerId,
            u.name,
            u.username,
            u.role ?? null,
            null,
            null,
            null,
            null,
            enrollmentCellFor(reg),
            deenrollmentCell,
            ...(teamOn(sheet) ? [null] : []),
            crypto.randomUUID(),
          ]),
        );
      return { name: sheet.name, columns: columnsFor(sheet), rows, lists: [{ columns: USER.roles, options: rolesFor(sheet) }, ...boundaryLists(rowRegs), ...dateLists(rowRegs)] };
    }
    const rowRegs = [];
    registers.forEach((reg, ri) => {
      for (let i = 0; i < sheet.perRegister; i++, n++) {
        rowRegs.push(reg);
        const name = SAMPLE_NAMES[n % SAMPLE_NAMES.length] ?? "User";
        const sample = SAMPLE_VILLAGES[ri % SAMPLE_VILLAGES.length];
        rows.push([
          reg.name,
          eventCell(reg),
          ...boundaryCells(reg, sample),
          `WR-demo-${367900 + n}`,
          name,
          `${name}${Math.floor(n / SAMPLE_NAMES.length) + 1}`,
          sampleRoles(sheet)[i % sampleRoles(sheet).length] ?? null,
          null,
          null,
          null,
          null,
          enrollmentCellFor(reg),
          deenrollmentCell,
          ...(teamOn(sheet) ? [(i % 3) + 1] : []),
          crypto.randomUUID(),
        ]);
      }
    });
    return {
      name: sheet.name,
      columns: columnsFor(sheet),
      rows,
      lists: [{ columns: USER.roles, options: rolesFor(sheet) }, ...boundaryLists(rowRegs), ...dateLists(rowRegs)],
    };
  });
  return {
    fileName: "Attendee_Template.xlsx",
    sheets: dataSheets,
    audit: {
      action: "Template Downloaded",
      details: `User mapping template downloaded for ${registers.map((r) => r.name).join(", ")}`,
    },
  };
}

export const downloadUserMappingTemplate = () => downloadWorkbook(buildUserMappingTemplate());

/** "2026-11-23" stays as is; "23/11/2026" (typed in Excel) becomes "2026-11-23". */
const isoDate = (v) => {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v ?? "");
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : v || "";
};

/** Users from an uploaded mapping file; rows without a name or a known Register ID are skipped. */
async function parseUserMappingTemplate(file) {
  const sheets = await readTemplate(file, [USER.workerId, REGISTER_ID]);
  const byName = new Map(getRegisters(getState()).map((r) => [r.name.toLowerCase(), r]));
  const users = [];
  let skipped = 0;
  for (const row of sheets.flat()) {
    const register = byName.get(row.get(REGISTER_ID).toLowerCase());
    const name = row.get(USER.name);
    if (!register || !name) {
      skipped++;
      continue;
    }
    // The tab a row is on says the user type ("Frontline Workers" -> "Frontline Worker").
    const type = USER_SHEETS.some((sh) => sh.name === row.sheet) ? row.sheet.replace(/s$/, "") : undefined;
    users.push({
      registerId: register.id,
      name,
      workerId: row.get(USER.workerId) || name,
      username: row.get(USER.username),
      ...(type ? { type } : {}),
      role: USER.roles.map(row.get).filter(Boolean).join(", "),
      boundary: row.get(USER.boundary) || register.boundaryName || register.boundary,
      teamCode: row.get(USER.teamCode),
      enrollmentDate: isoDate(row.get(USER.enrollment)),
      deenrollmentDate: isoDate(row.get(USER.deenrollment)),
      status: "Active",
    });
  }
  if (!users.length) throw new Error("No rows match an existing register. Check the Register ID column.");
  return { users, skipped, byName };
}

/** Checks an uploaded mapping file without saving. Returns { users, registers, skipped } counts. */
export async function checkUserMappingTemplate(file) {
  const { users, skipped } = await parseUserMappingTemplate(file);
  return { users: users.length, registers: new Set(users.map((u) => u.registerId)).size, skipped };
}

/** Parses an uploaded user mapping template and maps users to registers. */
export async function uploadUserMappingTemplate(file) {
  const { users, byName } = await parseUserMappingTemplate(file);
  attendanceActions.addUsers(users);
  const byRegister = new Map();
  for (const u of users) byRegister.set(u.registerId, [...(byRegister.get(u.registerId) ?? []), u]);
  const names = new Map([...byName.values()].map((r) => [r.id, r.name]));
  attendanceActions.log(
    [...byRegister].map(([id, list]) => ({
      action: "Users Mapped",
      register: names.get(id) ?? "",
      details: `${list.length} ${list.length === 1 ? "user" : "users"} mapped from ${file.name} · Roles: ${[
        ...new Set(list.flatMap((u) => u.role.split(", ")).filter(Boolean)),
      ].join(", ")}`,
    })),
  );
  return { users: users.length, registers: byRegister.size };
}

/* ---------- Simple single-sheet exports ---------- */

async function simpleSheet(sheetName, headers, rows) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  return writeXlsxFile(
    [headers.map((h) => ({ value: h, fontWeight: "bold" })), ...rows.map((row) => row.map((v) => (v === "" ? null : v)))],
    { sheet: sheetName, columns: headers.map((h) => ({ width: Math.max(14, h.length + 4) })), stickyRowsCount: 1 },
  ).toBlob();
}

export async function downloadSimpleSheet(fileName, sheetName, headers, rows, audit) {
  saveBlob(await simpleSheet(sheetName, headers, rows), fileName);
  if (audit) attendanceActions.log([audit]);
}

const REGISTER_EXPORT_HEADERS = [
  "Register ID", "Boundary Level", "Boundary", "Attendance Frequency", "Attendance Officer",
  "Number of Users", "User Name", "User ID", "Role", "Team Code", "Status",
];

function registerExportRows(register, users) {
  const base = [
    register.name,
    register.boundary,
    register.boundaryName || null,
    register.frequency,
    register.officer || null,
    register.users,
  ];
  const mapped = users.filter((u) => u.registerId === register.id);
  return mapped.length
    ? mapped.map((u) => [...base, u.name, u.workerId, u.role, u.teamCode || null, u.status])
    : [[...base, null, null, null, null, null]];
}

const safeFileName = (name) => name.replace(/[^\w.-]+/g, "_").replace(/^_+|_+$/g, "") || "register";

/** Downloads registers either as one sheet (`single`) or one file each in a zip (`individual`). */
export async function downloadRegisters(registers, mode) {
  if (!registers.length) return;
  const { users } = getState();
  const countLabel = `${registers.length} ${registers.length === 1 ? "register" : "registers"}`;

  if (mode === "single" || registers.length === 1) {
    const rows = registers.flatMap((r) => registerExportRows(r, users));
    const fileName = registers.length === 1 ? `${safeFileName(registers[0].name)}.xlsx` : `Attendance_Registers_${registers.length}.xlsx`;
    saveBlob(await simpleSheet("Attendance Registers", REGISTER_EXPORT_HEADERS, rows), fileName);
    attendanceActions.log(
      registers.map((r) => ({
        action: "Register Downloaded",
        register: r.name,
        details: registers.length === 1 ? "Register downloaded" : `Downloaded in a single sheet with ${countLabel}`,
      })),
    );
    return;
  }

  const { zipSync } = await import("fflate");
  const files = {};
  for (const r of registers) {
    let name = `${safeFileName(r.name)}.xlsx`;
    for (let n = 2; files[name]; n++) name = `${safeFileName(r.name)}_${n}.xlsx`;
    const blob = await simpleSheet("Attendance Register", REGISTER_EXPORT_HEADERS, registerExportRows(r, users));
    files[name] = new Uint8Array(await blob.arrayBuffer());
  }
  saveBlob(new Blob([zipSync(files)], { type: "application/zip" }), `Attendance_Registers_${registers.length}.zip`);
  attendanceActions.log(
    registers.map((r) => ({
      action: "Register Downloaded",
      register: r.name,
      details: `Downloaded as an individual register (zip of ${countLabel})`,
    })),
  );
}

/** Re-downloads a file the user uploaded. */
export function downloadFile(file) {
  saveBlob(file, file.name);
}

/* ---------- Edit Team Code ---------- */

/**
 * The user mapping template for one register, filled in with its users as they are now.
 * Every column is locked (greyed out) except Team Code.
 */
export function buildTeamCodeTemplate(registerId) {
  const s = getState();
  const reg = getRegisters(s).find((r) => r.id === registerId);
  const users = reg ? mappedUsers(reg, s.users) : [];
  const grey = (value) => ({ value: value ?? "", backgroundColor: "#EEEEEE" });
  const greyDate = (iso) => (iso ? { ...dateCell(iso), backgroundColor: "#EEEEEE" } : grey(""));
  const roles = (u) => [0, 1, 2, 3, 4].map((i) => grey((u.role ?? "").split(", ")[i] ?? ""));
  // The same tabs as the user mapping template; Team Code is only on Frontline Workers.
  const sheets = USER_SHEETS.map((sheet) => {
    const columns = userColumns(sheet.teamCode).map((c) =>
      c.code === USER.teamCode ? { ...c, tone: "editable", help: "Change the team code. Users with the same code are in the same team." } : c.hidden ? c : { ...c, tone: "fixed", help: "Can't be changed here." },
    );
    const rows = users
      .filter((u) => `${u.type}s` === sheet.name)
      .map((u) => [
        grey(reg?.name),
        grey(reg?.event ? (reg.eventFrom && reg.eventTo ? `${reg.event} (${fmtDay(reg.eventFrom)} to ${fmtDay(reg.eventTo)})` : reg.event) : ""),
        grey(u.boundary || reg?.boundaryName),
        reg?.boundaryCode ?? null,
        grey(u.workerId),
        grey(u.name),
        grey(u.username || u.workerId),
        ...roles(u),
        greyDate(u.enrollmentDate),
        greyDate(u.deenrollmentDate),
        ...(sheet.teamCode ? [u.teamCode || null] : []),
        crypto.randomUUID(),
      ]);
    return { name: sheet.name, columns, rows };
  });
  return {
    fileName: `${safeFileName(reg?.name ?? "Register")}_Team_Codes.xlsx`,
    sheets,
    audit: { action: "Template Downloaded", register: reg?.name ?? "", details: "Team code template downloaded" },
  };
}

/** Reads an uploaded team code file: { workerId: teamCode } for every user row. */
async function readTeamCodes(file) {
  const rows = (await readTemplate(file, [USER.workerId, USER.teamCode])).flat();
  const codes = {};
  for (const row of rows) if (row.get(USER.workerId)) codes[row.get(USER.workerId)] = row.get(USER.teamCode);
  if (!Object.keys(codes).length) throw new Error("This file has no users in it.");
  return codes;
}

/** Checks an uploaded team code file: how many users it has and how many codes change. */
export async function checkTeamCodeFile(registerId, file) {
  const codes = await readTeamCodes(file);
  const users = getState().users.filter((u) => u.registerId === registerId && u.workerId in codes);
  return { users: users.length, changed: users.filter((u) => (u.teamCode || "") !== codes[u.workerId]).length };
}

/** Saves the team codes from an uploaded file. */
export async function uploadTeamCodeFile(registerId, file) {
  const codes = await readTeamCodes(file);
  const reg = getRegisters(getState()).find((r) => r.id === registerId);
  return { changed: attendanceActions.setTeamCodes(reg, codes) };
}
