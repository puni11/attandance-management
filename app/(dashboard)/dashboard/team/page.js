import DashboardShell from "@/components/layout/dashboard-shell";
import TeamPage from "@/components/TeamPage";
import { getCurrentUser } from "@/lib/permissions";


export default async function EmployeesPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (!["manager"].includes(user.role)) {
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
      <TeamPage />
    </DashboardShell>
  );
}
