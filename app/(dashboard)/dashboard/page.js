
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/permissions";
import DashboardShell from "@/components/layout/dashboard-shell";
import EmployeeDashboardClient from "@/components/dashboard/employee-dashboard-client";
import PushNotificationManager from "@/components/PushNotificationManager";
import TestPushButton from "@/components/TestPushButton";

export default async function EmployeesPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (!["admin", "hr","manager", "employee"].includes(user.role)) {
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
      <EmployeeDashboardClient />
      <PushNotificationManager />
      <TestPushButton />
    </DashboardShell>
  );
}
