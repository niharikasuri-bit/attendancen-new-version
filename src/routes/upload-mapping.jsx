import { CircleCheck } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { TemplateUploadPage } from "@/components/template-upload-page";
import { useAttendanceStore } from "@/lib/attendance-store";
import { buildTeamCodeTemplate, buildUserMappingTemplate, checkTeamCodeFile, checkUserMappingTemplate, downloadUserMappingTemplate, downloadWorkbook, uploadTeamCodeFile, uploadUserMappingTemplate } from "@/lib/templates";

const SAME_DATE = "Same date for all users";

const plural = (n, word) => `${n} ${n === 1 ? word : `${word}s`}`;

const formatDate = (iso) =>
  iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";

const enrollmentText = (o) => (o?.enrollment === SAME_DATE ? `${formatDate(o.enrollmentDate)} for all` : "Per user");

/** "15 users mapped to 3 registers", plus any rows that were skipped. */
function describeMappingCheck({ users, registers, skipped }) {
  const main = `${plural(users, "user")} mapped to ${plural(registers, "register")}`;
  return skipped ? `${main} · ${plural(skipped, "row")} skipped (no name or unknown Register ID)` : main;
}

export default function UploadMapping() {
  const { mappingIds, mappingOptions } = useAttendanceStore();
  const registerCount = mappingIds.length;
  const navigate = useNavigate();
  // Opened from View Register (`?register=`): after the upload, go back to that register with a toast.
  const [params] = useSearchParams();
  const fromRegister = params.get("register");
  const backToRegister = (result) => {
    if (!fromRegister) return false;
    const n = result?.users ?? 0;
    navigate(`/attendance/registers/${fromRegister}?from=manage`, { state: { toast: `${n} ${n === 1 ? "user" : "users"} mapped successfully` } });
    return true;
  };

  // Edit Team Code (`?team=1`): the same upload screen, with this register's users and only Team Code open.
  if (fromRegister && params.get("team") === "1") {
    return (
      <TemplateUploadPage
        title="Upload Populated User Mapping Template"
        previewTitle="Edit Team Code"
        previewNote={{
          title: "Info",
          text: "Only Team Code can be changed. Download the template, change the team codes in Excel, then upload the file on this page.",
        }}
        previewSummary={["Team Code only"]}
        buildTemplate={() => buildTeamCodeTemplate(fromRegister)}
        downloadTemplate={() => downloadWorkbook(buildTeamCodeTemplate(fromRegister))}
        upload={(file) => uploadTeamCodeFile(fromRegister, file)}
        check={(file) => checkTeamCodeFile(fromRegister, file)}
        describeCheck={({ users, changed }) => `${plural(users, "user")} · ${changed ? `${plural(changed, "team code")} changed` : "no team codes changed"}`}
        resultHint="how many team codes change"
        onUploaded={(result) => {
          const n = result?.changed ?? 0;
          navigate(`/attendance/registers/${fromRegister}?from=manage`, { state: { toast: n ? `Team codes updated for ${plural(n, "user")}` : "No team codes changed" } });
          return true;
        }}
        backTo={`/attendance/registers/${fromRegister}?from=manage`}
        success={{ header: () => null, message: () => null }}
        successFooter={{ againLabel: "Edit Again", nextLabel: "Go to Register", nextTo: `/attendance/registers/${fromRegister}?from=manage` }}
      />
    );
  }

  return (
    <TemplateUploadPage
      title="Upload Populated User Mapping Template"
      previewTitle="Generated User Mapping Template"
      previewNote={{
        title: "Info",
        text: "Download the template, fill in the required details for each user in Excel, then upload the filled file on this page.",
      }}
      previewSummary={[plural(registerCount, "register"), `Enrollment: ${enrollmentText(mappingOptions)}`]}
      buildTemplate={buildUserMappingTemplate}
      downloadTemplate={downloadUserMappingTemplate}
      upload={uploadUserMappingTemplate}
      onUploaded={backToRegister}
      check={checkUserMappingTemplate}
      describeCheck={describeMappingCheck}
      resultHint="how many users are mapped"
      backTo={fromRegister ? `/attendance/map-template?register=${fromRegister}` : "/attendance/map-summary"}
      showGeneratedModal
      generatedModal={{
        title: "User Mapping Template Generated",
        message: "Your user mapping template is ready. Review it, then download it and add your users' details before uploading.",
      }}
      success={{
        cardClass: "mt-6 overflow-hidden rounded-lg bg-card shadow-sm",
        header: (result) => (
          <div className="bg-green-700 px-8 py-16 text-center">
            <CircleCheck className="mx-auto size-12 text-white" strokeWidth={1.5} />
            <h2 className="mt-4 font-condensed text-3xl font-bold text-white">
              {result
                ? `${plural(result.users, "User")} Mapped to ${plural(result.registers, "Register")} Successfully!`
                : "Users Mapped Successfully!"}
            </h2>
          </div>
        ),
        message: (result) => (
          <>
            The populated user mapping template you uploaded has been added successfully
            {result && (
              <>
                {" "}
                and {plural(result.users, "user")} mapped to {plural(result.registers, "register")}
              </>
            )}
            . Download a copy now, and manage it anytime from <strong className="font-semibold">Manage Attendance Register</strong>.
          </>
        ),
      }}
      successFooter={{ againLabel: "Map More Users", nextLabel: "Go to Manage Attendance Register", nextTo: "/attendance/registers" }}
    />
  );
}
