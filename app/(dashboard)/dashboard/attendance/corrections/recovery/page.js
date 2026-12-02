
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/permissions";
import DashboardShell from "@/components/layout/dashboard-shell";
import CorrectionRecoveryClient from "@/components/attendance/correction-recovery-client";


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
      <CorrectionRecoveryClient />
    </DashboardShell>
  );
}
