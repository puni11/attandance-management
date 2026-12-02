
import { redirect } from "next/navigation";

import AttendanceHistoryClient from "@/components/attendance/attendance-history-client";
import { getCurrentUser } from "@/lib/permissions";
import DashboardShell from "@/components/layout/dashboard-shell";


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

  return (
    <DashboardShell user={safeUser}>
      <AttendanceHistoryClient />
    </DashboardShell>
  );
}
