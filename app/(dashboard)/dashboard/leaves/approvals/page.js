
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/permissions";
import DashboardShell from "@/components/layout/dashboard-shell";
import LeavesClient from "@/components/leaves/leaves-client";
import LeaveApprovalsClient from "@/components/leaves/leave-approvals-client";

export default async function EmployeesPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (!["admin", "hr", "manager"].includes(user.role)) {
    redirect("/dashboard");
  }

  const safeUser = {
    name: user.name,
    email: user.email,
    role: user.role,
    employeeCode: user.employeeCode || "",
  };

  return (
    <DashboardShell user={safeUser}>
      <LeaveApprovalsClient />
    </DashboardShell>
  );
}
