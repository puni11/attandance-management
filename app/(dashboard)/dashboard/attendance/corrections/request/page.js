
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/permissions";
import DashboardShell from "@/components/layout/dashboard-shell";
import CorrectionApprovalsClient from "@/components/attendance/correction-approvals-client";
import AttendanceCorrectionRequestClient from "@/components/attendance/attendance-correction-request-client";
import { getIndiaDateTime } from "@/lib/attendance/helpers";


export default async function AttendanceHistoryPage() {
 const user =  await getCurrentUser()

  if (!user) {
    redirect("/login");
  }
   const safeUser = {
    name: user.name,
    email: user.email,
    role: user.role,
    employeeCode: user.employeeCode || "",
  };
  const initialDate = getIndiaDateTime().dateKey;

  return (
    <DashboardShell user={safeUser}>
      <AttendanceCorrectionRequestClient initialDate={initialDate}/>
    </DashboardShell>
  );
}
