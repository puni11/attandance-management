
import { redirect } from "next/navigation";
import AttendanceClient from "@/components/attendance/attendance-client";
import { getCurrentUser } from "@/lib/permissions";
import DashboardShell from "@/components/layout/dashboard-shell";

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
      <AttendanceClient />
    </DashboardShell>
  );
}
