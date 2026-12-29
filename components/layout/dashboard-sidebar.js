"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  LayoutDashboard,
  Users,
  Building2,
  CalendarCheck,
  ClipboardList,
  CalendarDays,
  Settings,
  Clock3,
  Clock10,
  ChevronDown,
  QrCode,
  History,
  FileClock,
  FileText,
  ShieldCheck,
  ClipboardCheck,
  Users2Icon,
} from "lucide-react";

import DashboardBottomNav from "./dashboard-bottom-nav";

const navigation = [
  // OVERVIEW
  {
    title: "Overview",
    items: [
      {
        label: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        roles: ["employee", "manager", "hr", "admin"],
      },
    ],
  },

  // WORKFORCE
  {
    title: "Workforce",
    items: [
      {
        label: "Employees",
        href: "/dashboard/employees",
        icon: Users,
        roles: ["manager", "hr", "admin"],
      },
      {
        label: "Team",
        href: "/dashboard/team",
        icon: Users2Icon,
        roles: ["manager"],
      },
      
      {
        label: "Departments",
        href: "/dashboard/departments",
        icon: Building2,
        roles: ["hr", "admin"],
      },
        {
        label: "Colleague",
        href: "/dashboard/colleague",
        icon: Users,
        roles: ["manager", "hr", "admin", 'employee'],
      },
    ],
  },

  // ATTENDANCE
  {
    title: "Attendance",
    items: [
      {
        label: "Attendance",
        href: "/dashboard/attendance",
        icon: CalendarCheck,
        roles: ["employee", "manager", "hr", "admin"],

        children: [
          {
            label: "Attendance Overview",
            href: "/dashboard/attendance",
            icon: CalendarCheck,
            roles: ["employee", "manager", "hr", "admin"],
          },
          {
            label: "Attendance History",
            href: "/dashboard/attendance/history",
            icon: History,
            roles: ["employee", "manager", "hr", "admin"],
          },
          {
            label: "Late Arrival Request",
            href: "/dashboard/attendance/late-arrival",
            icon: Clock3,
            roles: ["employee", "manager", "hr", "admin"],
          },
          {
            label: "Late Arrival Approvals",
            href: "/dashboard/attendance/late-approvals",
            icon: Clock10,
            roles: ["manager", "hr", "admin"],
          },
        ],
      },

      // CORRECTIONS
      {
        label: "Corrections",
        href: "/dashboard/attendance/corrections",
        icon: ClipboardCheck,
        roles: ["employee", "manager", "hr", "admin"],

        children: [
          {
            label: "Corrections Overview",
            href: "/dashboard/attendance/corrections",
            icon: ClipboardCheck,
            roles: ["employee", "manager", "hr", "admin"],
          },
          {
            label: "Correction Request",
            href: "/dashboard/attendance/corrections/request",
            icon: FileClock,
            roles: ["employee", "manager", "hr", "admin"],
          },
          {
            label: "Correction Recovery",
            href: "/dashboard/attendance/corrections/recovery",
            icon: History,
            roles: ["manager", "hr", "admin"],
          },
        ],
      },

      // ATTENDANCE REVIEW
      {
        label: "Attendance Review",
        href: "/dashboard/attendance/review",
        icon: ClipboardCheck,
        roles: ["manager", "hr", "admin"],
      },

      // ATTENDANCE REPORTS
      {
        label: "Attendance Reports",
        href: "/dashboard/attendance/reports",
        icon: FileText,
        roles: ["manager", "hr", "admin"],
      },

      // AUDIT LOGS
      {
        label: "Audit Logs",
        href: "/dashboard/attendance/audit-logs",
        icon: ShieldCheck,
        roles: ["hr", "admin"],
      },

      // LEAVE MANAGEMENT
      {
        label: "Leave Management",
        href: "/dashboard/leaves",
        icon: ClipboardList,
        roles: ["employee", "manager", "hr", "admin"],

        children: [
          {
            label: "Leave Overview",
            href: "/dashboard/leaves",
            icon: ClipboardList,
            roles: ["employee", "manager", "hr", "admin"],
          },
          {
            label: "Leave Approvals",
            href: "/dashboard/leaves/approvals",
            icon: ClipboardCheck,
            roles: ["manager", "admin"],
          },
        ],
      },

      // HOLIDAYS
      {
        label: "Holiday Calendar",
        href: "/dashboard/holidays",
        icon: CalendarDays,
        roles: ["employee", "manager", "hr", "admin"],
      },
    ],
  },

  // SYSTEM
  {
    title: "System",
    items: [
      {
        label: "Settings",
        href: "/dashboard/settings",
        icon: Settings,
        roles: ["hr", "admin"],
      },
    ],
  },
];

const FOCUS =
  "outline-none focus-visible:ring-2 focus-visible:ring-[#1C1C1E]/40";

/**
 * Responsive navigation:
 *  - lg and up  -> fixed left sidebar (desktop)
 *  - below lg   -> floating bottom dock (mobile / tablet)
 */
export default function DashboardSidebar({ user }) {
  const pathname = usePathname();
  const userRole = user?.role?.toLowerCase();

  const [expandedMenus, setExpandedMenus] = useState({});

  /* Groups with only the items / children this role may see */
  const groups = useMemo(() => {
    const allowed = (entry) => entry.roles?.includes(userRole) || false;

    return navigation
      .map((group) => ({
        ...group,
        items: group.items.filter(allowed).map((item) => ({
          ...item,
          children: item.children?.filter(allowed) ?? [],
        })),
      }))
      .filter((group) => group.items.length > 0);
  }, [userRole]);

  /* Longest match wins, so nested routes light up only one page */
  const { activeOwner, activeHref } = useMemo(() => {
    const isMatch = (href) =>
      href === "/dashboard"
        ? pathname === href
        : pathname === href || pathname.startsWith(href + "/");

    let best = { owner: null, href: "" };

    groups.forEach((group) =>
      group.items.forEach((item) => {
        const leaves = item.children.length ? item.children : [item];
        leaves.forEach((leaf) => {
          if (isMatch(leaf.href) && leaf.href.length > best.href.length) {
            best = { owner: item.href, href: leaf.href };
          }
        });
      })
    );

    return { activeOwner: best.owner, activeHref: best.href };
  }, [pathname, groups]);

  // Open the menu that contains the current page
  useEffect(() => {
    if (!activeOwner) return;
    setExpandedMenus((previous) => ({ ...previous, [activeOwner]: true }));
  }, [activeOwner]);

  const toggleMenu = (href) =>
    setExpandedMenus((previous) => ({ ...previous, [href]: !previous[href] }));

  return (
    <>
      {/* ============ DESKTOP SIDEBAR ============ */}
      <aside className="fixed inset-y-0 left-0 z-50 hidden w-[260px] flex-col border-r border-black/[0.06] bg-[#F3F2EE] lg:flex">
        {/* BRAND */}
        <div className="flex h-[76px] shrink-0 items-center px-6">
          <Link href="/dashboard" className={`flex items-center gap-3 rounded-full ${FOCUS}`}>
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1C1C1E] text-white">
              <Clock3 size={21} />
            </span>

            <span>
              <span className="block text-lg font-medium leading-tight tracking-tight text-[#1C1C1E]">
                Attendify
              </span>
              <span className="block text-[11px] text-[#85857d]">
                Workforce Management
              </span>
            </span>
          </Link>
        </div>

        {/* NAVIGATION */}
        <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto px-4 pb-6 pt-3">
          {groups.map((group) => (
            <div key={group.title}>
              <p className="mb-2 px-4 text-xs font-medium text-[#85857d]">
                {group.title}
              </p>

              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const hasChildren = item.children.length > 0;
                  const expanded = !!expandedMenus[item.href];

                  const isCurrentPage = !hasChildren && item.href === activeHref;
                  const ownsCurrentPage = hasChildren && item.href === activeOwner;

                  const rowStyle = isCurrentPage
                    ? "bg-[#1C1C1E] text-white"
                    : ownsCurrentPage
                      ? "bg-white text-[#1C1C1E] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                      : "text-[#55554f] hover:bg-black/[0.05] hover:text-[#1C1C1E]";

                  return (
                    <div key={item.href}>
                      {/* PARENT */}
                      <div className={`flex items-center rounded-full transition-colors ${rowStyle}`}>
                        <Link
                          href={item.href}
                          aria-current={isCurrentPage ? "page" : undefined}
                          className={`flex h-11 min-w-0 flex-1 items-center gap-3 rounded-full px-4 text-sm font-medium ${FOCUS}`}
                        >
                          <Icon size={18} strokeWidth={1.9} className="shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </Link>

                        {hasChildren && (
                          <button
                            type="button"
                            onClick={() => toggleMenu(item.href)}
                            aria-label={`${expanded ? "Collapse" : "Expand"} ${item.label}`}
                            aria-expanded={expanded}
                            className={`mr-1.5 flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-black/[0.06] ${FOCUS}`}
                          >
                            <ChevronDown
                              size={16}
                              className={`transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
                            />
                          </button>
                        )}
                      </div>

                      {/* SUBMENU */}
                      {hasChildren && expanded && (
                        <div className="ml-6 mt-1 space-y-0.5 border-l border-black/10 pl-3">
                          {item.children.map((child) => {
                            const ChildIcon = child.icon;
                            const current = child.href === activeHref;

                            return (
                              <Link
                                key={child.href}
                                href={child.href}
                                aria-current={current ? "page" : undefined}
                                className={`flex h-10 items-center gap-2.5 rounded-full px-3.5 text-[13px] font-medium transition-colors ${FOCUS} ${
                                  current
                                    ? "bg-[#1C1C1E] text-white"
                                    : "text-[#6f6f68] hover:bg-black/[0.05] hover:text-[#1C1C1E]"
                                }`}
                              >
                                <ChildIcon size={15} strokeWidth={1.9} className="shrink-0" />
                                <span className="truncate">{child.label}</span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* FOOTER */}
        <div className="shrink-0 p-4">
          <div
            className="rounded-[22px] p-4"
            style={{ background: "linear-gradient(160deg,#EBF1DD 0%,#DDE8C9 100%)" }}
          >
            <p className="text-sm font-medium text-[#1C1C1E]">
              Attendance Management
            </p>
            <p className="mt-0.5 text-[11px] text-[#6f7a5c]">Version 1.0.0</p>
          </div>
        </div>
      </aside>

      {/* ============ MOBILE / TABLET DOCK ============ */}
      <DashboardBottomNav user={user} />
    </>
  );
}