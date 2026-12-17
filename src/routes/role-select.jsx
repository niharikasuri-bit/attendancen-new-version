import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BadgeCheck, ClipboardCheck, PencilLine, SearchCheck, Settings } from "lucide-react";
import { AlertCard } from "@egovernments/digit-ui-components";

// First screen of the prototype, as on the Studio role picker: picking a role opens it.
// Only the campaign admin's screens are built; the other roles show an info message.
const ROLES = [
  { id: "admin", icon: Settings, title: "Campaign admin", text: "Sets the rules, generates the templates, then maps users", to: "/campaign" },
  { id: "supervisor", icon: ClipboardCheck, title: "Proximity supervisor", text: "Marks own attendance, checks and corrects the registers in their wards", to: "/supervisor" },
  { id: "editor", icon: PencilLine, title: "Payment editor", text: "Resolves flags and corrects lines, each with a reason" },
  { id: "reviewer", icon: SearchCheck, title: "Payment reviewer", text: "Checks every changed line and the totals" },
  { id: "approver", icon: BadgeCheck, title: "Payment approver", text: "Approves, signs where required, and releases" },
];

export default function RoleSelect() {
  const navigate = useNavigate();
  const [notBuilt, setNotBuilt] = useState("");

  // Picking a role goes straight in; there is no Continue button.
  const open = (r) => {
    if (r.to) return navigate(r.to);
    setNotBuilt(r.id);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <div className="h-1 w-full bg-accent" />
      <header className="flex h-14 items-center gap-3 border-b border-border bg-topbar px-4">
        <div className="flex size-8 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-accent">HCM</div>
        <span className="text-[15px] font-bold tracking-tight text-foreground">DIGIT HCM</span>
      </header>

      <main className="flex-1 px-6 pb-12 pt-8">
        <h1 className="text-[40px] font-bold leading-[1.14] text-heading">Choose Your Role</h1>
        <p id="role-desc" className="mt-2 text-base text-[#363636]">
          Choose the role you want to continue as.
        </p>

        <ul aria-describedby="role-desc" className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {ROLES.map((r) => (
            <li key={r.id} className="flex">
              <button
                id={`role-${r.id}`}
                type="button"
                onClick={() => open(r)}
                className="flex w-full flex-col rounded-lg border border-border bg-card p-6 text-left shadow-[0_1px_4px_rgba(0,0,0,.12)] transition-colors hover:border-primary hover:ring-1 hover:ring-inset hover:ring-primary focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-heading"
              >
                <span aria-hidden="true" className="grid size-12 place-items-center rounded-lg bg-[#FBEEE8] text-primary">
                  <r.icon className="size-6" />
                </span>
                <span className="mt-4 block text-xl font-bold leading-[1.14] text-heading">{r.title}</span>
                <span className="mt-2 block text-base text-[#707070]">{r.text}</span>
              </button>
            </li>
          ))}
        </ul>
        {notBuilt && (
          <div className="mt-4" role="status">
            <AlertCard
              variant="default"
              label="Info"
              style={{ maxWidth: "none" }}
              textStyle={{ color: "#363636" }}
              text="The screens for this role are not in this prototype yet. Choose Campaign admin to continue."
            />
          </div>
        )}
      </main>

    </div>
  );
}
