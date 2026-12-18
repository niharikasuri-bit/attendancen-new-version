import { useEffect } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import CampaignSetup from "./routes/campaign-setup";
import RoleSelect from "./routes/role-select";
import AttendanceHome from "./routes/attendance-home";
import CustomizeTemplate from "./routes/customize-template";
import RegisterSummary from "./routes/register-summary";
import UploadRegisters from "./routes/upload-registers";
import MapTemplate from "./routes/map-template";
import SupervisorHome from "./routes/supervisor-home";
import SupervisorRegister from "./routes/supervisor-register";
import SupervisorMe from "./routes/supervisor-me";
import SupervisorRegisters from "./routes/supervisor-registers";
import SupervisorLog from "./routes/supervisor-log";
import SupervisorApprove from "./routes/supervisor-approve";
import SupervisorWaiting from "./routes/supervisor-waiting";
import { AddUser, BulkUploadUsers, UserManagement } from "./routes/user-management";
import MapSummary from "./routes/map-summary";
import UploadMapping from "./routes/upload-mapping";
import ManageRegisters from "./routes/manage-registers";
import ViewRegister from "./routes/view-register";
import AuditLog from "./routes/audit-log";
import HelpCenter from "./routes/help-center";

const TITLES = {
  "/": "Choose Your Role",
  "/campaign": "Campaign Setup",
  "/supervisor": "Attendance",
  "/supervisor/registers": "Registers",
  "/supervisor/change-log": "Change Log",
  "/supervisor/approve": "Approve Registers",
  "/supervisor/waiting": "Days Waiting",
  "/supervisor/me": "My Attendance",
  "/supervisor/audit-log": "Audit Log",
  "/users": "User Management",
  "/users/new": "Add User",
  "/users/upload": "Bulk Upload Users",
  "/attendance": "Attendance Setup & Management",
  "/attendance/customize": "Customize Attendance Register Template",
  "/attendance/register-summary": "Preview Your Attendance Register Template",
  "/attendance/upload": "Upload Populated Register Template",
  "/attendance/map-template": "Customize User Mapping Template",
  "/attendance/map-summary": "Preview Your User Mapping Template",
  "/attendance/upload-mapping": "Upload Populated User Mapping Template",
  "/attendance/registers": "Manage Attendance Register",
  "/attendance/audit-log": "Attendance Audit Log",
  "/attendance/help": "Help Center",
};

function useDocumentTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    const path = pathname.replace(/\/+$/, "") || "/";
    const title = TITLES[path] ?? (path.startsWith("/attendance/registers/") || path.startsWith("/supervisor/registers/") ? "View Register" : null);
    document.title = title ? `${title} | DIGIT HCM` : "DIGIT HCM";
    window.scrollTo(0, 0);
  }, [pathname]);
}

// Register selection now lives in the first step of the user mapping template.
function MapUsersRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/attendance/map-template${search}`} replace />;
}

function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">The page you're looking for doesn't exist or has been moved.</p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  useDocumentTitle();
  return (
    <Routes>
      <Route path="/" element={<RoleSelect />} />
      <Route path="/campaign" element={<CampaignSetup />} />
      <Route path="/supervisor" element={<SupervisorHome />} />
      <Route path="/supervisor/me" element={<SupervisorMe />} />
      <Route path="/supervisor/registers" element={<SupervisorRegisters />} />
      <Route path="/supervisor/change-log" element={<SupervisorLog />} />
      <Route path="/supervisor/approve" element={<SupervisorApprove />} />
      <Route path="/supervisor/waiting" element={<SupervisorWaiting />} />
      <Route path="/supervisor/audit-log" element={<AuditLog role="supervisor" />} />
      <Route path="/users" element={<UserManagement />} />
      <Route path="/users/new" element={<AddUser />} />
      <Route path="/users/upload" element={<BulkUploadUsers />} />
      <Route path="/supervisor/registers/:registerId" element={<SupervisorRegister />} />
      <Route path="/attendance" element={<AttendanceHome />} />
      <Route path="/attendance/new-register" element={<Navigate to="/attendance/customize" replace />} />
      <Route path="/attendance/customize" element={<CustomizeTemplate />} />
      <Route path="/attendance/register-summary" element={<RegisterSummary />} />
      <Route path="/attendance/upload" element={<UploadRegisters />} />
      <Route path="/attendance/map-users" element={<MapUsersRedirect />} />
      <Route path="/attendance/map-template" element={<MapTemplate />} />
      <Route path="/attendance/map-summary" element={<MapSummary />} />
      <Route path="/attendance/upload-mapping" element={<UploadMapping />} />
      <Route path="/attendance/registers" element={<ManageRegisters />} />
      <Route path="/attendance/registers/:registerId" element={<ViewRegister />} />
      <Route path="/attendance/audit-log" element={<AuditLog />} />
      <Route path="/attendance/help" element={<HelpCenter />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
