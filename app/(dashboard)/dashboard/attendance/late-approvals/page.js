
import { redirect } from "next/navigation";

import LateApprovalsClient from "@/components/attendance/late-approvals-client";
import DashboardShell from "@/components/layout/dashboard-shell";
import { getCurrentUser } from "@/lib/permissions";

export const metadata = {
  title: "Late Arrival Approvals",
};

export default async function LateApprovalsPage() {
 
const user = await await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const role = user.role;
  if (!["manager", "hr", "admin"].includes(role)) {
    redirect("/dashboard");
  }
  const safeUser = {
    name: user.name,
    email: user.email,
    role: user.role,
    employeeCode: user.employeeCode || "",
  };
  return (
  
  <DashboardShell user={safeUser}>  <LateApprovalsClient role={role} />
  
  </DashboardShell>
  )
}
