import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ClipboardList, CloudUpload, Fingerprint, Inbox, ListChecks, MapPinned, PackagePlus, Pencil, Wallet } from "lucide-react";
import { AppShell, Breadcrumb } from "@/components/app-shell";
import { hasGeneratedRegisters } from "./attendance-home";
import { useOverlayLoader } from "@/components/loader";

const DELIVERY_COPY =
  "Add key details about how the resources will be delivered. This includes setting the delivery dates, the number of cycles and rounds, and any rules or conditions that need to be followed. These settings help make sure the campaign runs smoothly and reaches the right people at the right time.";

const TASKS = [
  {
    icon: MapPinned,
    title: "Select your Boundaries for the campaign",
    description:
      "Select the boundaries where you want to run the campaign. The areas you choose will determine where facilities and resources are allocated and how the campaign activities are planned.",
    action: "Edit Boundaries",
  },
  { icon: PackagePlus, title: "Define your Delivery Strategy", description: DELIVERY_COPY, action: "Edit Delivery Strategy" },
  {
    icon: ClipboardList,
    title: "Setup your mobile app",
    description: "Configure your mobile app to fit campaign needs. Create and manage forms, customize the interface, choose features and adjust key settings.",
    action: "Edit App",
  },
  { icon: CloudUpload, title: "Upload Data", description: DELIVERY_COPY, action: "Edit Data" },
  {
    icon: Fingerprint,
    title: "Configure Attendance",
    description: "Set up attendance for your campaign by marking non-working days, selecting how attendance will be captured, and creating registers to map users.",
    action: "Setup Attendance Register",
    to: "/attendance",
  },
  { icon: ListChecks, title: "Define Checklists", description: DELIVERY_COPY, action: "Edit Checklists" },
];

/** Grey uppercase label with a rule running to the right. */
function SectionHeading({ children }) {
  return (
    <h2 className="mb-3 mt-6 flex items-center gap-4 text-sm font-bold uppercase tracking-wide text-muted-foreground">
      <span className="shrink-0">{children}</span>
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
    </h2>
  );
}

function TaskList({ tasks }) {
  return (
    <div className="space-y-3">
      {tasks.map((task) => {
        const buttonClass = `w-[190px] shrink-0 rounded-sm px-4 py-2 text-center text-xs font-medium transition-colors ${
          task.disabled
            ? "cursor-not-allowed border border-border bg-muted text-muted-foreground"
            : task.action.startsWith("Edit ")
              ? "border border-primary bg-card text-primary hover:bg-primary/5"
              : "border border-primary bg-primary text-primary-foreground hover:brightness-95"
        }`;
        return (
          <section key={task.title} className={`rounded-sm border border-border bg-card px-5 py-4 ${task.disabled ? "opacity-70" : ""}`}>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <task.icon className={`size-6 shrink-0 ${task.disabled ? "text-muted-foreground" : "text-primary"}`} strokeWidth={1.75} />
                <h3 className={`text-base font-bold ${task.disabled ? "text-muted-foreground" : "text-heading"}`}>{task.title}</h3>
              </div>
              {task.disabled ? (
                <button disabled className={buttonClass}>
                  {task.action}
                </button>
              ) : task.to ? (
                <Link to={task.to} className={buttonClass}>
                  {task.action}
                </Link>
              ) : (
                <button className={buttonClass}>{task.action}</button>
              )}
            </div>
            <p className="mt-3 max-w-4xl text-xs leading-relaxed text-muted-foreground">{task.description}</p>
          </section>
        );
      })}
    </div>
  );
}

const ATTENDANCE = TASKS.find((t) => t.to === "/attendance");

const SETUP_TABS = [
  { id: "attendance", label: "Attendance" },
  { id: "payments", label: "Payments" },
];

/** Attendance | Payments, as the tabs on the Studio Published Service page. */
function SetupTabs() {
  const navigate = useNavigate();
  const withLoader = useOverlayLoader();
  const [tab, setTab] = useState("attendance");
  // First time: Setup Attendance. Once registers exist: Manage Attendance Register.
  const returning = hasGeneratedRegisters();
  const onKeyDown = (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = tab === "attendance" ? "payments" : "attendance";
    setTab(next);
    document.getElementById(`setup-tab-${next}`)?.focus();
  };
  return (
    <div className="mt-6 overflow-hidden rounded-lg border border-border bg-card">
      <div role="tablist" aria-label="Setup" onKeyDown={onKeyDown} className="grid grid-cols-2 border-b border-border">
        {SETUP_TABS.map((t) => {
          const on = tab === t.id;
          return (
            <button
              key={t.id}
              id={`setup-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls="setup-panel"
              tabIndex={on ? 0 : -1}
              onClick={() => setTab(t.id)}
              className={`relative h-14 text-left text-xl focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-[6px] focus-visible:outline-primary ${
                on
                  ? "z-10 rounded-t-lg border-2 border-b-4 border-primary bg-card pl-[22px] pr-6 font-medium text-primary"
                  : "px-6 text-muted-foreground hover:bg-[#FBEEE8] hover:text-[#A33E0B]"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div id="setup-panel" role="tabpanel" aria-labelledby={`setup-tab-${tab}`}>
        {tab === "attendance" ? (
          <>
            <div className="grid gap-3 p-6">
              <h2 className="flex items-center gap-3 text-base font-bold text-heading">
                <Fingerprint className="size-6 text-primary" strokeWidth={1.75} aria-hidden="true" />
                Manage Attendance
              </h2>
              <p className="max-w-4xl text-xs leading-relaxed text-muted-foreground">Attendance is taken in registers. A supervisor uses a register to mark the users in that register present or absent. Set up the registers first, then add users to each register.</p>
            </div>
            <div className="flex flex-wrap gap-4 border-t border-border px-6 py-4">
              <button
                type="button"
                onClick={() => withLoader("Redirecting to HRMS…", () => navigate("/users"), 1500)}
                className="min-w-[190px] whitespace-nowrap rounded-sm border border-primary bg-card px-4 py-2 text-center text-xs font-medium text-primary hover:border-[#A33E0B] hover:bg-[#FBEEE8] hover:text-[#A33E0B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Add User to Register
              </button>
              <Link
                to={returning ? "/attendance/registers" : ATTENDANCE.to}
                className="min-w-[190px] whitespace-nowrap rounded-sm border border-primary bg-primary px-4 py-2 text-center text-xs font-medium text-primary-foreground hover:bg-[#A63E0B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {returning ? "Manage Attendance Register" : ATTENDANCE.action}
              </Link>
            </div>
          </>
        ) : (
          <div className="grid gap-3 p-6">
            <h2 className="flex items-center gap-3 text-base font-bold text-heading">
              <Wallet className="size-6 text-primary" strokeWidth={1.75} aria-hidden="true" />
              Payments
            </h2>
            <p role="status" className="flex items-center gap-2 rounded-md border border-dashed border-[#B1B4B6] bg-[#FAFAFA] px-4 py-3 text-xs text-muted-foreground">
              <Inbox className="size-4 shrink-0" aria-hidden="true" />
              Payment setup is not in this prototype yet.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function CampaignSetup() {
  return (
    <AppShell>
      <main className="min-w-0 flex-1 px-6 pb-12 pt-4">
        <div className="mx-auto max-w-5xl">
          <div className="flex items-center justify-between text-xs">
            <Breadcrumb items={[{ label: "Home", to: "/campaign" }, { label: "Module selection" }]} />
          </div>

          <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-bold text-heading">
                Campaign Name 1
                <Pencil className="size-4 text-primary" />
              </h1>
              <p className="mt-1.5 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                21 August - 30 August, 2025
                <Pencil className="size-3 text-primary" />
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-sm border border-primary/60 bg-primary/5 px-3 py-1.5 text-xs text-primary">Seasonal Malaria Chemoprevention (SMC)</span>
              <span className="rounded-sm border border-border bg-card px-3 py-1.5 text-xs text-heading">Multiround</span>
            </div>
          </div>

          <p className="mt-4 max-w-4xl text-xs leading-relaxed text-muted-foreground">
            Complete the tasks below one by one to set up your campaign. Your progress will be saved as a draft until you click <strong className="font-semibold">Create Campaign</strong>. You can
            edit these details anytime before the campaign begins.
          </p>

          <SetupTabs />

          <SectionHeading>Your Campaign Configuration</SectionHeading>
          <TaskList tasks={TASKS.filter((t) => t.to !== "/attendance")} />
        </div>
      </main>
    </AppShell>
  );
}
