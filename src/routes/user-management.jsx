import { useCallback, useId, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, Download, FileSpreadsheet, Plus, Search, Trash2, Upload, Users } from "lucide-react";
import { AppShell, Breadcrumb, FlowFooter } from "@/components/app-shell";
import { backButtonClass, primaryButtonClass } from "@/components/flow-controls";
import { useOverlayLoader } from "@/components/loader";
import { Stat, StatStrip, Toast } from "@/components/supervisor-ui";
import { BOUNDARIES_BY_LEVEL, GENDERS, HRMS_ROLES, UPLOAD_COLUMNS, hrmsActions, levelOfRole, useHrmsUsers } from "@/lib/hrms-data";
import { downloadSimpleSheet } from "@/lib/templates";

const outlineButton =
  "inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-sm border border-primary bg-white px-4 text-sm font-medium text-primary hover:bg-[#FBEEE8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const solidButton =
  "inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-sm bg-primary px-4 text-sm font-medium text-primary-foreground hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50";
// Same field look as the Manage Attendance Register filters.
const fieldClass =
  "mt-1 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary";

/** Native select with the chevron drawn inside the field, as on Manage Attendance Register. */
function Dropdown({ className = "", disabled, children, ...rest }) {
  return (
    <div className="relative">
      <select
        {...rest}
        disabled={disabled}
        className={`${fieldClass} appearance-none pr-9 ${disabled ? "cursor-not-allowed border-[#D6D5D4] bg-[#F3F3F3] text-[#505A5F]" : ""} ${className}`}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 mt-0.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
    </div>
  );
}
const th = "px-4 py-3 text-xs font-bold text-heading";
const td = "px-4 py-3 text-sm text-foreground";
const PAGE_SIZE = 10;
const date = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

/** Label above a field; a red asterisk marks a required answer. */
function Labelled({ id, label, required, error, children }) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
        {required && <span className="text-[#B91900]"> *</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-[#B91900]">
          {error}
        </p>
      )}
    </div>
  );
}

/** The two ways to add users, at the top of User Management. */
function AddButtons() {
  return (
    <div className="flex flex-wrap gap-3">
      <Link to="/users/upload" className={outlineButton}>
        <Upload className="size-4" aria-hidden="true" /> Bulk Upload Users
      </Link>
      <button type="button" disabled className="inline-flex h-10 cursor-not-allowed items-center justify-center gap-2 whitespace-nowrap rounded-sm border border-[#D6D5D4] bg-[#E6E6E6] px-4 text-sm font-medium text-[#505A5F]">
        <Plus className="size-4" aria-hidden="true" /> Add User Manually
      </button>
    </div>
  );
}

export function UserManagement() {
  const users = useHrmsUsers();
  const location = useLocation();
  const [toast, setToast] = useState(() => location.state?.toast ?? "");
  const closeToast = useCallback(() => setToast(""), []);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [level, setLevel] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const ids = { q: useId(), role: useId(), level: useId(), status: useId() };
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter(
      (u) =>
        (!q || u.name.toLowerCase().includes(q) || u.mobile.includes(q) || u.id.toLowerCase().includes(q)) &&
        (!role || u.role === role) &&
        (!level || u.level === level) &&
        (!status || (status === "Active") === u.active),
    );
  }, [users, query, role, level, status]);
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const at = Math.min(page, pages - 1);
  const rows = list.slice(at * PAGE_SIZE, at * PAGE_SIZE + PAGE_SIZE);
  const active = users.filter((u) => u.active).length;
  const filtered = query || role || level || status;
  const set = (fn) => (e) => {
    fn(e.target.value);
    setPage(0);
  };

  return (
    <AppShell>
      <main className="min-w-0 flex-1 bg-muted/40 px-6 pb-12 pt-4">
        <Breadcrumb items={[{ label: "Home", to: "/campaign" }, { label: "User Management" }]} />
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-condensed text-3xl font-bold text-heading">User Management</h1>
            <p className="mt-1 text-sm text-muted-foreground">All the users in HRMS for this campaign. Add users one at a time, or upload many at once from a template.</p>
          </div>
          <AddButtons />
        </div>

        <div className="mt-4">
          <StatStrip>
            <Stat label="Total users" value={users.length} />
            <Stat label="Active" value={active} />
            <Stat label="Inactive" value={users.length - active} />
            <Stat label="Roles" value={new Set(users.map((u) => u.role)).size} />
          </StatStrip>
        </div>

        {/* Filters in their own box, as on Manage Attendance Register; they apply as you choose. */}
        <form role="search" aria-label="Filter users" onSubmit={(e) => e.preventDefault()} className="mt-4 flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card px-5 py-4">
            <div className="w-72">
              <label htmlFor={ids.q} className="block text-xs font-medium text-foreground">
                Search by name, mobile number or user ID
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 mt-0.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <input id={ids.q} type="search" value={query} onChange={set(setQuery)} placeholder="Search users" className={`${fieldClass} pl-9`} />
              </div>
            </div>
            <div className="w-56">
              <label htmlFor={ids.role} className="block text-xs font-medium text-foreground">
                Role
              </label>
              <Dropdown id={ids.role} value={role} onChange={set(setRole)} >
                <option value="">All roles</option>
                {HRMS_ROLES.map((r) => (
                  <option key={r.name}>{r.name}</option>
                ))}
              </Dropdown>
            </div>
            <div className="w-44">
              <label htmlFor={ids.level} className="block text-xs font-medium text-foreground">
                Boundary level
              </label>
              <Dropdown id={ids.level} value={level} onChange={set(setLevel)} >
                <option value="">All levels</option>
                {Object.keys(BOUNDARIES_BY_LEVEL).map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </Dropdown>
            </div>
            <div className="w-40">
              <label htmlFor={ids.status} className="block text-xs font-medium text-foreground">
                Status
              </label>
              <Dropdown id={ids.status} value={status} onChange={set(setStatus)} >
                <option value="">All statuses</option>
                <option>Active</option>
                <option>Inactive</option>
              </Dropdown>
            </div>
            <button
              type="button"
              disabled={!filtered}
              style={{ marginLeft: "auto" }}
              onClick={() => {
                setQuery("");
                setRole("");
                setLevel("");
                setStatus("");
                setPage(0);
              }}
              className="h-10 text-sm font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:text-[#505A5F] disabled:no-underline"
            >
              Clear Search
            </button>
        </form>

        <section aria-label="Users" className="mt-4 rounded-lg border border-border bg-card">
          <div className="flex min-h-12 items-center px-4 py-2">
            <p role="status" className="text-sm text-muted-foreground">
              {filtered ? `Showing ${list.length} of ${users.length} users` : `${users.length} users`}
            </p>
          </div>
          {rows.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-left">
                <caption className="sr-only">Users in HRMS</caption>
                <thead>
                  <tr className="bg-muted">
                    {["Name", "User ID", "Mobile Number", "Role", "Boundary", "Added", "Status"].map((h) => (
                      <th key={h} scope="col" className={th}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((u) => (
                    <tr key={u.id} className="border-b border-border last:border-0">
                      <th scope="row" className={`${td} font-medium`}>
                        {u.name}
                      </th>
                      <td className={`${td} tabular-nums`}>{u.id}</td>
                      <td className={`${td} tabular-nums`}>{u.mobile}</td>
                      <td className={td}>{u.role}</td>
                      <td className={td}>
                        {u.boundary}
                        <span className="block text-xs text-muted-foreground">{u.level}</span>
                      </td>
                      <td className={td}>
                        {date(u.added)}
                        <span className="block text-xs text-muted-foreground">{u.source}</span>
                      </td>
                      <td className={td}>
                        <span className={`rounded-xs px-2 py-0.5 text-xs font-semibold ${u.active ? "bg-[#F1FFF8] text-[#00703C]" : "bg-[#F3F3F3] text-[#505A5F]"}`}>{u.active ? "Active" : "Inactive"}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mx-4 mb-4 grid justify-items-center gap-2 rounded-md border border-dashed border-[#B1B4B6] px-4 py-10 text-center">
              <Users className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">No users match your search</p>
              <p className="text-sm text-muted-foreground">Check the spelling, or change the filters.</p>
            </div>
          )}
          {list.length > PAGE_SIZE && (
            <nav aria-label="Pages" className="flex items-center justify-end gap-3 border-t border-border px-4 py-2 text-sm text-foreground">
              <span>
                {at * PAGE_SIZE + 1}–{Math.min((at + 1) * PAGE_SIZE, list.length)} of {list.length}
              </span>
              <button type="button" aria-label="Previous page" disabled={at === 0} onClick={() => setPage(at - 1)} className="grid size-8 place-items-center rounded-sm hover:bg-muted disabled:text-[#B1B4B6]">
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <button type="button" aria-label="Next page" disabled={at >= pages - 1} onClick={() => setPage(at + 1)} className="grid size-8 place-items-center rounded-sm hover:bg-muted disabled:text-[#B1B4B6]">
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </nav>
          )}
        </section>
      </main>
      <Toast text={toast} onClose={closeToast} />
    </AppShell>
  );
}

/** Add one user by hand (the HRMS form). */
export function AddUser() {
  const navigate = useNavigate();
  const withLoader = useOverlayLoader();
  const [form, setForm] = useState({ name: "", mobile: "", gender: "", role: "", boundary: "" });
  const [errors, setErrors] = useState({});
  const level = form.role ? levelOfRole(form.role) : null;
  const set = (k) => (e) => {
    const v = e.target.value;
    setForm((f) => ({ ...f, [k]: v, ...(k === "role" && levelOfRole(v) !== levelOfRole(f.role) ? { boundary: "" } : {}) }));
    setErrors((x) => ({ ...x, [k]: "" }));
  };
  const save = (e) => {
    e.preventDefault();
    const next = {
      name: form.name.trim() ? "" : "Enter the user's full name.",
      mobile: /^0\d{10}$/.test(form.mobile.trim()) ? "" : "Enter an 11-digit mobile number starting with 0.",
      role: form.role ? "" : "Select a role.",
      boundary: form.boundary ? "" : "Select a boundary.",
    };
    setErrors(next);
    const first = Object.keys(next).find((k) => next[k]);
    if (first) return document.getElementById(`au-${first}`)?.focus();
    withLoader("Adding user…", () => {
      const u = hrmsActions.add({ ...form, name: form.name.trim(), mobile: form.mobile.trim() });
      navigate("/users", { state: { toast: `${u.name} added as ${u.role}.` } });
    });
  };
  const err = (k) => (errors[k] ? { "aria-invalid": true, "aria-describedby": `au-${k}-error` } : {});

  return (
    <AppShell>
      <main className="min-w-0 flex-1 bg-muted/40 px-6 pb-28 pt-4">
        <Breadcrumb items={[{ label: "Home", to: "/campaign" }, { label: "User Management", to: "/users" }, { label: "Add User" }]} />
        <h1 className="mt-3 font-condensed text-3xl font-bold text-heading">Add User</h1>
        <p className="mt-1 text-sm text-muted-foreground">Fill in the user's details. They can sign in once they are added.</p>
        <form id="add-user" onSubmit={save} noValidate className="mt-4 grid gap-6 rounded-lg border border-border bg-card p-6">
          <section aria-labelledby="au-personal" className="grid gap-4">
            <h2 id="au-personal" className="text-lg font-bold text-heading">
              Personal Details
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              <Labelled id="au-name" label="Full name" required error={errors.name}>
                <input id="au-name" value={form.name} onChange={set("name")} autoComplete="off" className={fieldClass} {...err("name")} />
              </Labelled>
              <Labelled id="au-mobile" label="Mobile number" required error={errors.mobile}>
                <input id="au-mobile" inputMode="numeric" value={form.mobile} onChange={set("mobile")} placeholder="08012345678" className={fieldClass} {...err("mobile")} />
              </Labelled>
              <Labelled id="au-gender" label="Gender">
                <Dropdown id="au-gender" value={form.gender} onChange={set("gender")} >
                  <option value="">Select</option>
                  {GENDERS.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </Dropdown>
              </Labelled>
            </div>
          </section>
          <section aria-labelledby="au-work" className="grid gap-4 border-t border-border pt-6">
            <h2 id="au-work" className="text-lg font-bold text-heading">
              Role and Boundary
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              <Labelled id="au-role" label="Role" required error={errors.role}>
                <Dropdown id="au-role" value={form.role} onChange={set("role")}  {...err("role")}>
                  <option value="">Select</option>
                  {HRMS_ROLES.map((r) => (
                    <option key={r.name}>{r.name}</option>
                  ))}
                </Dropdown>
              </Labelled>
              <Labelled id="au-boundary" label={level ? `Boundary (${level})` : "Boundary"} required error={errors.boundary}>
                <Dropdown id="au-boundary" value={form.boundary} onChange={set("boundary")} disabled={!level} {...err("boundary")}>
                  <option value="">{level ? "Select" : "Select a role first"}</option>
                  {(BOUNDARIES_BY_LEVEL[level] ?? []).map((b) => (
                    <option key={b.name}>{b.name}</option>
                  ))}
                </Dropdown>
              </Labelled>
            </div>
          </section>
        </form>
      </main>
      <FlowFooter>
        <Link to="/users" className={backButtonClass}>
          <ChevronLeft className="size-4" aria-hidden="true" /> Back
        </Link>
        <button type="submit" form="add-user" className={primaryButtonClass}>
          Add User
        </button>
      </FlowFooter>
    </AppShell>
  );
}

const TEMPLATE_EXAMPLE = [["Amina Gidado", "08031452001", "Female", "Distributor", "Tudun Wada"]];

/** Reads the uploaded sheet: one user per row, under the template's column titles. */
async function readUsers(file) {
  const { default: readXlsxFile } = await import("read-excel-file/browser");
  const sheets = await readXlsxFile(file);
  const rows = (Array.isArray(sheets[0]?.data) ? sheets[0].data : sheets) ?? [];
  const head = (rows[0] ?? []).map((c) => String(c ?? "").trim());
  const missing = UPLOAD_COLUMNS.filter((c) => !head.includes(c));
  if (missing.length) return { error: `This file is not the user template. Missing columns: ${missing.join(", ")}.` };
  const col = (r, c) => String(r[head.indexOf(c)] ?? "").trim();
  const users = [];
  const problems = [];
  rows.slice(1).forEach((r, i) => {
    if (r.every((c) => c === null || c === "")) return;
    const u = { name: col(r, "Name"), mobile: col(r, "Mobile Number"), gender: col(r, "Gender"), role: col(r, "Role"), boundary: col(r, "Boundary") };
    if (!u.name || !u.mobile || !HRMS_ROLES.some((x) => x.name === u.role) || !u.boundary) problems.push(i + 2);
    else users.push(u);
  });
  if (!users.length && !problems.length) return { error: "The file has no users. Fill in at least one row under the column titles." };
  if (problems.length) return { error: `Rows ${problems.slice(0, 5).join(", ")}${problems.length > 5 ? "…" : ""} need a name, mobile number, a role from the list and a boundary.` };
  return { users };
}

/** Standard bulk upload: download the template, fill it in, upload it. */
export function BulkUploadUsers() {
  const navigate = useNavigate();
  const withLoader = useOverlayLoader();
  const input = useRef(null);
  const [file, setFile] = useState(null);
  const [check, setCheck] = useState(null); // { users } | { error }
  const [dragging, setDragging] = useState(false);
  const pick = async (f) => {
    if (!f) return;
    setFile(f);
    if (!/\.xlsx$/i.test(f.name)) return setCheck({ error: "Upload an Excel file (.xlsx)." });
    setCheck({ checking: true });
    try {
      setCheck(await readUsers(f));
    } catch {
      setCheck({ error: "This file could not be read. Download the template and try again." });
    }
  };
  const clear = () => {
    setFile(null);
    setCheck(null);
    if (input.current) input.current.value = "";
  };
  const download = () =>
    withLoader("Downloading template…", () =>
      downloadSimpleSheet("User_Upload_Template.xlsx", "Users", UPLOAD_COLUMNS, TEMPLATE_EXAMPLE, { action: "Template Downloaded", details: "User upload template downloaded" }),
    );
  const submit = () =>
    withLoader("Uploading users…", () => {
      const added = hrmsActions.addMany(check.users, file.name);
      navigate("/users", { state: { toast: `${added.length} ${added.length === 1 ? "user" : "users"} added.` } });
    }, 1500);

  return (
    <AppShell>
      <main className="min-w-0 flex-1 bg-muted/40 px-6 pb-28 pt-4">
        <Breadcrumb items={[{ label: "Home", to: "/campaign" }, { label: "User Management", to: "/users" }, { label: "Bulk Upload User Data" }]} />
        <section aria-labelledby="bu-title" className="mt-3 rounded-lg border border-border bg-card p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <h1 id="bu-title" className="font-condensed text-3xl font-bold text-heading">
              Bulk Upload User Data
            </h1>
            <button type="button" onClick={download} className={outlineButton}>
              <Download className="size-4" aria-hidden="true" /> Download Template
            </button>
          </div>
          <p className="mt-2 text-sm text-[#505A5F]">Please populate the downloaded template with user data and upload the Excel sheet.</p>
          {!file ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                pick(e.dataTransfer.files?.[0]);
              }}
              className={`mt-5 grid justify-items-center gap-3 rounded-md border border-dashed px-4 py-8 text-center ${dragging ? "border-primary bg-[#FBEEE8]" : "border-[#B1B4B6] bg-[#FAFAFA]"}`}
            >
              <Upload className="size-9 text-[#9E9E9E]" strokeWidth={2.5} aria-hidden="true" />
              <p className="text-sm text-[#505A5F]">
                Drag and drop your filled excel sheet or{" "}
                <button type="button" onClick={() => input.current?.click()} className="font-medium text-primary underline">
                  browse in my files
                </button>
              </p>
            </div>
          ) : (
            <div className="mt-5 grid gap-3">
              <div className="flex items-center gap-3 rounded-md border border-[#D6D5D4] bg-[#FAFAFA] px-4 py-3">
                <FileSpreadsheet className="size-6 text-[#00703C]" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{file.name}</span>
                <button type="button" onClick={clear} aria-label={`Remove ${file.name}`} className="grid size-8 place-items-center rounded-sm text-[#505A5F] hover:bg-muted">
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
              <p
                role="status"
                className={`flex items-center gap-2 rounded-md border-l-4 px-4 py-3 text-sm ${
                  check?.error ? "border-[#B91900] bg-[#FFF4F4] text-[#B91900]" : check?.users ? "border-[#00703C] bg-[#F1FFF8] text-[#00703C]" : "border-[#B1B4B6] bg-muted text-[#505A5F]"
                }`}
              >
                {check?.error && <CircleAlert className="size-4 shrink-0" aria-hidden="true" />}
                {check?.checking && "Checking the file…"}
                {check?.error}
                {check?.users && `${check.users.length} ${check.users.length === 1 ? "user is" : "users are"} ready to add.`}
              </p>
            </div>
          )}
          <input ref={input} type="file" accept=".xlsx" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => pick(e.target.files?.[0])} />
        </section>
      </main>
      <FlowFooter>
        <Link to="/users" className={backButtonClass}>
          <ArrowLeft className="size-4" aria-hidden="true" /> Back
        </Link>
        <button type="button" disabled={!check?.users} onClick={submit} className={`${primaryButtonClass} inline-flex items-center gap-1.5`}>
          Next <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </FlowFooter>
    </AppShell>
  );
}
