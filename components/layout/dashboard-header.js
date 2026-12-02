
"use client";

import { signOut } from "next-auth/react";
import {
  Menu,
  Bell,
  LogOut,
  UserRound,
  ChevronDown,
} from "lucide-react";
import { useState } from "react";

export default function DashboardHeader({
  user,
  onMenuClick,
}) {
  const [profileOpen, setProfileOpen] = useState(false);

  const initials = (user?.name || "User")
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-gray-200 bg-white px-5 md:px-8">

      <div className="flex items-center gap-4">
        <button
          onClick={onMenuClick}
          className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 lg:hidden"
        >
          <Menu size={22} />
        </button>

        <div>
          <p className="text-sm font-semibold text-gray-800">
            Welcome back, {user?.name?.split(" ")[0]}
          </p>

          <p className="text-xs text-gray-400">
            Here's what's happening in your organization.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">

        <button
          className="relative rounded-xl border border-gray-200 p-2.5 text-gray-500 hover:bg-gray-50"
          title="Notifications"
        >
          <Bell size={19} />

          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" />
        </button>

        <div className="relative">
          <button
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-3 rounded-xl p-1.5 hover:bg-gray-50"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700">
              {initials}
            </div>

            <div className="hidden text-left sm:block">
              <p className="text-sm font-semibold text-gray-800">
                {user?.name}
              </p>

              <p className="text-xs capitalize text-gray-400">
                {user?.role}
              </p>
            </div>

            <ChevronDown size={16} className="hidden text-gray-400 sm:block" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-14 z-50 w-52 rounded-xl border border-gray-200 bg-white p-2 shadow-xl">

              <div className="border-b border-gray-100 px-3 py-2">
                <p className="text-sm font-semibold text-gray-800">
                  {user?.name}
                </p>
                <p className="truncate text-xs text-gray-400">
                  {user?.email}
                </p>
              </div>

              <button
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-red-600 hover:bg-red-50"
              >
                <LogOut size={17} />
                Sign out
              </button>
            </div>
          )}
        </div>

      </div>
    </header>
  );
}
