import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BadgeCheck, Check, ClipboardCheck, PencilLine, SearchCheck, Settings } from "lucide-react";
import { AlertCard } from "@egovernments/digit-ui-components";

// First screen of the prototype, as on the Studio role picker: pick a role, then Continue.
// Only the campaign admin's screens are built; the other roles show an info message.
const ROLES = [
  { id: "admin", icon: Settings, title: "Campaign admin", text: "Sets the rules, generates the templates, then maps users", to: "/campaign" },
  { id: "supervisor", icon: ClipboardCheck, title: "Proximity supervisor", text: "Marks attendance, then uploads for checking" },
  { id: "editor", icon: PencilLine, title: "Payment editor", text: "Resolves flags and corrects lines, each with a reason" },
  { id: "reviewer", icon: SearchCheck, title: "Payment reviewer", text: "Checks every changed line and the totals" },
  { id: "approver", icon: BadgeCheck, title: "Payment approver", text: "Approves, signs where required, and releases" },
];

export default function RoleSelect() {
  const navigate = useNavigate();
  const [role, setRole] = useState("");
  const [error, setError] = useState(false);
  const [notBuilt, setNotBuilt] = useState(false);

  const pick = (id) => {
    setRole(id);
    setError(false);
    setNotBuilt(false);
  };
  const onContinue = () => {
    const chosen = ROLES.find((r) => r.id === role);
    if (!chosen) return setError(true);
    if (chosen.to) return navigate(chosen.to);
    setNotBuilt(true);
  };
  const onKeyDown = (e) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = Math.max(0, ROLES.findIndex((r) => r.id === role));
    const next = ROLES[(i + step + ROLES.length) % ROLES.length];
    pick(next.id);
    document.getElementById(`role-${next.id}`)?.focus();
  };

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <div className="h-1 w-full bg-accent" />
      <header className="flex h-14 items-center gap-3 border-b border-border bg-topbar px-4">
        <div className="flex size-8 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-accent">HCM</div>
        <span className="text-[15px] font-bold tracking-tight text-foreground">DIGIT HCM</span>
      </header>

      <main className="flex-1 px-6 pb-28 pt-8">
        <h1 className="text-[40px] font-bold leading-[1.14] text-heading">Choose Your Role</h1>
        <p id="role-desc" className="mt-2 text-base text-[#363636]">
          Choose the role you want to continue as.
        </p>

        <div
          role="radiogroup"
          aria-label="Role"
          aria-describedby={error ? "role-desc role-error" : "role-desc"}
          onKeyDown={onKeyDown}
          className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        >
          {ROLES.map((r, i) => {
            const on = role === r.id;
            return (
              <button
                key={r.id}
                id={`role-${r.id}`}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on || (!role && i === 0) ? 0 : -1}
                onClick={() => pick(r.id)}
                className={`relative flex flex-col rounded-lg border bg-card p-6 text-left shadow-[0_1px_4px_rgba(0,0,0,.12)] transition-colors hover:border-primary focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-heading ${
                  on ? "border-primary ring-1 ring-inset ring-primary" : "border-border"
                }`}
              >
                {on && (
                  <span aria-hidden="true" className="absolute right-4 top-4 grid size-6 place-items-center rounded-full bg-primary text-white">
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                )}
                <span aria-hidden="true" className="grid size-12 place-items-center rounded-lg bg-[#FBEEE8] text-primary">
                  <r.icon className="size-6" />
                </span>
                <span className="mt-4 block text-xl font-bold leading-[1.14] text-heading">{r.title}</span>
                <span className="mt-2 block text-base text-[#707070]">{r.text}</span>
              </button>
            );
          })}
        </div>
        {error && (
          <p id="role-error" className="mt-2 text-sm text-[#B91900]">
            Select a role to continue.
          </p>
        )}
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

      <footer className="fixed bottom-0 left-0 right-0 z-30 flex justify-end border-t border-border bg-card px-6 py-3 shadow-[0_-1px_4px_rgba(0,0,0,.08)]">
        <button
          type="button"
          onClick={onContinue}
          className="h-10 min-w-[160px] rounded-sm bg-primary px-6 text-base font-medium text-primary-foreground hover:brightness-95 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-heading"
        >
          Continue
        </button>
      </footer>
    </div>
  );
}
