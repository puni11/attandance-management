
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/permissions";
import DashboardShell from "@/components/layout/dashboard-shell";
import { getIndiaDateTime } from "@/lib/attendance/helpers";
import AttendanceReviewClient from "@/components/attendance/attendance-review-client";

export const dynamic = "force-dynamic";

export default async function AttendancePage() {
  const user = await getCurrentUser()

  if (!user) {
    redirect("/login");
  }
 const safeUser = {
    name: user.name,
    email: user.email,
    role: user.role,
    employeeCode: user.employeeCode || "",
  };
  return (
    <DashboardShell user={safeUser}>
      <AttendanceReviewClient
      
      initialDate={getIndiaDateTime().dateKey}
      role={user.role}
      />
    </DashboardShell>
  );
}
