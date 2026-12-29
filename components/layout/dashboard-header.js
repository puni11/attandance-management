"use client";

import { useEffect, useRef, useState } from "react";
import { signOut } from "next-auth/react";
import { Bell, LogOut, ChevronDown, Clock3, User2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import HeaderSearch from "../HeaderSearch";

export default function DashboardHeader({ user }) {
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);

  const firstName = user?.name?.split(" ")[0];

  const initials = (user?.name || "User")
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  // Close the profile menu on outside tap or Escape
  useEffect(() => {
    if (!profileOpen) return;

    const onPointerDown = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setProfileOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [profileOpen]);

  return (
    <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-[#E8EAED] bg-[#F3F2EE]/90 px-5 backdrop-blur-xl md:px-8">
      <style>{`
        @keyframes profile-pop {
          from { opacity: 0; transform: translateY(-6px) scale(.97); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        .profile-pop {
          transform-origin: top right;
          animation: profile-pop .18s cubic-bezier(.2, .8, .2, 1) both;
        }
        @media (prefers-reduced-motion: reduce) { .profile-pop { animation: none; } }
      `}</style>

      {/* LEFT */}
      <div className="flex items-center gap-4">
        {/* Brand: shown where the sidebar is hidden */}
        <div className="flex items-center gap-2.5 lg:hidden">
             <Image
            src="/icons/icon-512.png"
            alt="Notifications"
            width={20}
            height={20}
            className="h-8 w-8 rounded-lg"
          />
          <span className="text-[17px] font-semibold text-[#202124]">
            GRRAS HRMS
          </span>
        </div>

        {/* Greeting: shown beside the sidebar */}
        <div className="hidden lg:block">
          <p className="text-sm font-semibold text-[#202124]">
            Welcome back, {firstName}
          </p>
          <p className="text-xs text-[#5F6368]">
            Here&apos;s what&apos;s happening in your organization.
          </p>
        </div>
      </div>

      {/* RIGHT */}
      <div className="flex items-center gap-2 sm:gap-3">
         <HeaderSearch />
        <button
          type="button"
          aria-label="Notifications"
          title="Notifications"
          className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#5F6368] outline-none transition-colors hover:bg-[#F1F3F4] focus-visible:ring-2 focus-visible:ring-[#1A73E8]"
        >
          <Bell size={20} strokeWidth={1.9} />
          <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#D93025] ring-2 ring-white" />
        </button>

        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={profileOpen}
            className="flex items-center gap-3 rounded-full p-1 outline-none transition-colors hover:bg-[#F1F3F4] focus-visible:ring-2 focus-visible:ring-[#1A73E8] sm:pr-3"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E8F0FE] text-sm font-semibold text-[#1A73E8]">
              {initials}
            </div>

            <div className="hidden text-left sm:block">
              <p className="text-sm font-semibold leading-tight text-[#202124]">
                {user?.name}
              </p>
              <p className="text-xs capitalize text-[#5F6368]">{user?.role}</p>
            </div>

            <ChevronDown
              size={16}
              className={`hidden text-[#5F6368] transition-transform duration-200 sm:block ${
                profileOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {profileOpen && (
            <div
              role="menu"
              className="profile-pop absolute right-0 top-14 z-50 w-60 rounded-2xl border border-black/5 bg-white p-2 shadow-[0_12px_40px_rgba(60,64,67,0.22)]"
            >
              <div className="border-b border-[#F1F3F4] px-3 pb-3 pt-2">
                <p className="text-sm font-semibold text-[#202124]">
                  {user?.name}
                </p>
                <p className="truncate text-xs text-[#5F6368]">{user?.email}</p>
              </div>
<Link
                
                href={'/dashboard/profile'}
                className="mt-2 flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#000] outline-none transition-colors hover:bg-[#e2e2e2] focus-visible:ring-2 focus-visible:ring-[#e2e2e2]"
              >
                <User2 size={17} />
                Profile
              </Link>
              <button
                type="button"
                role="menuitem"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="mt-2 flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#D93025] outline-none transition-colors hover:bg-[#FCE8E6] focus-visible:ring-2 focus-visible:ring-[#D93025]"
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