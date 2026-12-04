
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/permissions";
import DashboardShell from "@/components/layout/dashboard-shell";
import LateArrivalRequestClient from "@/components/attendance/late-arrival-request-client";

export default async function OfficeQrPage() {
  const user = await getCurrentUser();

  if (!user) redirect("/login");

  const safeUser = {
    name: user.name,
    email: user.email,
    role: user.role,
    employeeCode: user.employeeCode || "",
  };

  return (
    <DashboardShell user={safeUser}>
      <LateArrivalRequestClient user={safeUser} />
    </DashboardShell>
  );
}
