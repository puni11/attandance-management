
"use client";

import { useState } from "react";
import DashboardSidebar from "./dashboard-sidebar";
import DashboardHeader from "./dashboard-header";

export default function DashboardShell({ user, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-sans">

      <DashboardSidebar
      user={user}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="min-h-screen lg:pl-[260px]">

        <DashboardHeader
          user={user}
          onMenuClick={() => setSidebarOpen(true)}
        />

        <main className="">
          {children}
        </main>

      </div>
    </div>
  );
}
