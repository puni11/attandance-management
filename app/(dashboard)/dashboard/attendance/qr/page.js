
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/permissions";
import DashboardShell from "@/components/layout/dashboard-shell";
import OfficeQrManager from "@/components/attendance/office-qr-manager";

export default async function OfficeQrPage() {
  const user = await getCurrentUser();

  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/dashboard");

  const safeUser = {
    name: user.name,
    email: user.email,
    role: user.role,
    employeeCode: user.employeeCode || "",
  };

  return (
    <DashboardShell user={safeUser}>
      <OfficeQrManager />
    </DashboardShell>
  );
}
