/**
 * Help content, shared by the Help panel (suggested for this page) and the Help Center
 * (Documents, Videos, FAQs). Prototype content: titles and answers describe this attendance setup.
 */

export const TOPICS = [
  { id: "start", label: "Getting started" },
  { id: "registers", label: "Creating registers" },
  { id: "mapping", label: "Mapping users" },
  { id: "manage", label: "Managing registers" },
  { id: "audit", label: "Audit log" },
  { id: "supervise", label: "Supervising attendance" },
];
export const topicLabel = (t) => TOPICS.find((x) => x.id === t).label;

/** The topic each page's help comes from. */
const PAGE_TOPICS = [
  [/^\/attendance\/(customize|register-summary|upload)$/, "registers"],
  [/^\/attendance\/(map-template|map-summary|upload-mapping)$/, "mapping"],
  [/^\/attendance\/registers/, "manage"],
  [/^\/attendance\/audit-log$/, "audit"],
  [/^\/supervisor/, "supervise"],
];
export const pageTopic = (path) => PAGE_TOPICS.find(([re]) => re.test(path))?.[1] ?? "start";

// Concepts people need to understand, phrased as the questions they actually ask.
export const FAQS = [
  {
    id: "register",
    topic: "start",
    q: "What is an attendance register?",
    a: "A list of the people working in one boundary, such as a ward or a settlement, much like a class attendance sheet with one sheet per classroom and one row per student. Each day, an attendance officer marks everyone on it Present or Absent.",
  },
  {
    id: "template",
    topic: "start",
    q: "What is a template, and why do I need one?",
    a: "A template is an Excel file the system creates for you, like a form that has been partly filled in for you with what it knows from your choices, such as boundaries, Register IDs and dates. You check it, add anything missing, and upload it back. It lets you set up many registers or users at once instead of one by one.",
  },
  {
    id: "mapping",
    topic: "mapping",
    q: "What does mapping users mean?",
    a: "Adding people to a register so their attendance can be marked there, like writing the students' names on the attendance sheet before the first day. Each person is linked to one register through its Register ID.",
  },
  {
    id: "enrollment",
    topic: "mapping",
    q: "What is an enrollment date?",
    a: "The day a person joins a register. Attendance can only be marked for them from that date onwards. A de-enrollment date is optional and is the day they leave.",
  },
  {
    id: "boundary-level",
    topic: "registers",
    q: "What is a boundary level?",
    a: "A type of area. Levels go from the largest area to the smallest, and each area sits inside an area at the level above it. When you choose a level, you get one register for each area at that level.",
  },
  {
    id: "session",
    topic: "registers",
    q: "What is a session?",
    a: "One round of attendance in a day. “Once a day” means one session; “Twice a day” means two, for example morning and evening.",
  },
  {
    id: "active",
    topic: "manage",
    q: "What's the difference between users and active users?",
    a: "Users counts everyone ever mapped to a register. Active users are the people currently on it, so anyone who has been de-enrolled is left out.",
  },
  {
    id: "hidden",
    topic: "mapping",
    q: "Why can't I see some registers when mapping users?",
    a: "Registers that already have enrollment dates set can't be selected again, so they are hidden from that list.",
  },
  {
    id: "one-per-boundary",
    topic: "registers",
    q: "Why can't I create a register for boundaries that already have one?",
    a: "Each set of boundaries can only have one register. To change it, edit the existing register, or delete it in Manage Attendance Register and create a new one.",
  },
  {
    id: "team-code",
    topic: "manage",
    q: "How do I change a user's team code?",
    a: "Open the register and select Edit Team Code. Download the file, change the team codes, and upload it. Users with the same team code work together in one team.",
  },
  // Proximity supervisor
  {
    id: "sup-checkin",
    topic: "supervise",
    q: "How do I mark my own attendance?",
    a: "Select Check In. A face check starts by itself. If it doesn't work, use your PIN instead. Select Check Out at the end of the day.",
  },
  {
    id: "sup-own-approval",
    topic: "supervise",
    q: "Who approves my attendance?",
    a: "The person you report to. You can see each day you checked in and out on My Attendance.",
  },
  {
    id: "sup-waiting",
    topic: "supervise",
    q: "What is a day waiting for a decision?",
    a: "A day when a worker missed a session. It isn't counted or paid until you accept or reject it.",
  },
  {
    id: "sup-accept-reject",
    topic: "supervise",
    q: "What happens when I accept or reject a missed session?",
    a: "Accept: the day counts and is paid. Reject: the day does not count. Either way you choose a reason, and it is saved in the change log.",
  },
  {
    id: "sup-edit",
    topic: "supervise",
    q: "Can I change a worker's attendance?",
    a: "Yes, until the register is approved. Open the register, choose the day, change it and give a reason. The change log shows the attendance before and after.",
  },
  {
    id: "sup-worker-change",
    topic: "supervise",
    q: "How do I move, replace or remove a worker?",
    a: "Open the register and choose the worker. You can do this only while the billing period is running.",
  },
  {
    id: "sup-billing-period",
    topic: "supervise",
    q: "What is a billing period?",
    a: "The days that are paid together, for example one week. You approve registers after the billing period ends.",
  },
  {
    id: "sup-approve",
    topic: "supervise",
    q: "When can I approve a register?",
    a: "After the billing period ends, and once the register has no days waiting for a decision.",
  },
  {
    id: "sup-locked",
    topic: "supervise",
    q: "What does Locked mean?",
    a: "The register is approved, so its attendance can't be changed any more.",
  },
  {
    id: "sup-send-payment",
    topic: "supervise",
    q: "What does Send for Payment do?",
    a: "It sends the approved registers for the billing period as one file, so the workers can be paid.",
  },
  {
    id: "sup-change-log",
    topic: "supervise",
    q: "What is in the change log?",
    a: "Every change and decision on your registers: what changed, the reason, who made it and when.",
  },
  {
    id: "sup-audit",
    topic: "supervise",
    q: "What is in my audit log?",
    a: "Everything you did: check-ins, decisions, changes, approvals and registers sent for payment, with the date and time.",
  },
];

/** How-to videos, one for each task in the attendance setup. */
export const TUTORIALS = [
  { id: "t1", topic: "start", length: "3 min", popular: true, title: "A tour of attendance setup", desc: "Where everything is, and what to do first." },
  { id: "t2", topic: "registers", length: "5 min", popular: true, title: "Create attendance registers", desc: "Customize the register template, download it and upload it back." },
  { id: "t3", topic: "registers", length: "4 min", title: "Fill in the register template", desc: "What each column means, and how to avoid upload errors." },
  { id: "t4", topic: "mapping", length: "5 min", popular: true, title: "Map users to registers", desc: "Pick registers, set enrollment dates and download the template." },
  { id: "t5", topic: "mapping", length: "4 min", title: "Fill in the user mapping template", desc: "Frontline workers, markers and approvers, each on their own sheet." },
  { id: "t6", topic: "mapping", length: "3 min", title: "Fix errors in an uploaded file", desc: "Find the rows with errors, correct them and upload the file again." },
  { id: "t7", topic: "manage", length: "3 min", title: "Manage your registers", desc: "Find, view, edit and delete registers." },
  { id: "t8", topic: "manage", length: "2 min", title: "Download a register", desc: "Download registers as a single Excel sheet or one file each." },
  { id: "t9", topic: "audit", length: "2 min", title: "Read the audit log", desc: "See who downloaded, created, edited or deleted a register, and when." },
  // Proximity supervisor: each page shows the videos for its own tasks (`page`).
  { id: "t10", topic: "supervise", page: /^\/supervisor(\/me)?$/, length: "2 min", popular: true, title: "Check in and check out", desc: "Mark your own attendance with a face check or your PIN." },
  { id: "t11", topic: "supervise", page: /^\/supervisor(\/waiting|\/registers\/.+)?$/, length: "3 min", title: "Review missed sessions", desc: "Accept or reject a day, with a reason." },
  { id: "t12", topic: "supervise", page: /^\/supervisor\/registers(\/.+)?$/, length: "3 min", title: "Edit attendance", desc: "Change a day and give a reason. Move, replace or remove a worker." },
  { id: "t13", topic: "supervise", page: /^\/supervisor(\/approve)?$/, length: "4 min", title: "Approve registers and send for payment", desc: "After the billing period ends, approve registers and send them as one file." },
  { id: "t14", topic: "supervise", page: /^\/supervisor\/(change-log|audit-log)$/, length: "2 min", title: "Read the change log", desc: "See every change and decision on your registers." },
  { id: "t15", topic: "manage", page: /^\/attendance\/registers\/.+/, length: "2 min", title: "Edit team codes", desc: "Download the users, change their team codes and upload the file." },
];

export const DOCS = [
  { id: "d1", topic: "start", format: "PDF", title: "Attendance setup guide", desc: "Every step, from creating registers to mapping users." },
  { id: "d2", topic: "registers", format: "XLSX", title: "Register template sample", desc: "A filled-in example of the attendance register template." },
  { id: "d3", topic: "mapping", format: "XLSX", title: "User mapping template sample", desc: "A filled-in example with frontline workers, markers and approvers." },
  { id: "d4", topic: "mapping", format: "PDF", title: "Roles in attendance", desc: "What frontline workers, markers and approvers do." },
  { id: "d5", topic: "start", format: "PDF", title: "Upload errors explained", desc: "Each upload error, what causes it and how to fix it." },
];
