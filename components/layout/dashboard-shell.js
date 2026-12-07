"use client";

import DashboardSidebar from "./dashboard-sidebar";
import DashboardHeader from "./dashboard-header";

export default function DashboardShell({ user, children }) {
  return (
    <div className="min-h-screen bg-[#F8F9FA] font-sans">
      {/* Sidebar on desktop, bottom dock on mobile (handled inside) */}
      <DashboardSidebar user={user} />

      <div className="min-h-screen lg:pl-[260px]">
        <DashboardHeader user={user} />

        {/* Bottom padding on mobile keeps content clear of the dock */}
        <main className="pb-28 lg:pb-0">{children}</main>
      </div>
    </div>
  );
}