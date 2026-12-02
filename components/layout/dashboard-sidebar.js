
"use client";

import { useEffect, useState } from "react";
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
  X,
  QrCode,
  History,
  FileClock,
  FileText,
  ShieldCheck,
  ClipboardCheck,
} from "lucide-react";

const navigation = [
  // OVERVIEW
  {
    title: "OVERVIEW",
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
    title: "WORKFORCE",
    items: [
      {
        label: "Employees",
        href: "/dashboard/employees",
        icon: Users,
        roles: ["manager", "hr", "admin"],
      },
      {
        label: "Departments",
        href: "/dashboard/departments",
        icon: Building2,
        roles: ["hr", "admin"],
      },
    ],
  },

  // ATTENDANCE
  {
    title: "ATTENDANCE",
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
            label: "QR Attendance",
            href: "/dashboard/attendance/qr",
            icon: QrCode,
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
    title: "SYSTEM",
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

export default function DashboardSidebar({
  user,
  open = true,
  onClose,
}) {
  const pathname = usePathname();

  const userRole = user?.role?.toLowerCase();

  const [expandedMenus, setExpandedMenus] = useState({});

  // ROLE ACCESS
  const hasAccess = (item) => {
    return item.roles?.includes(userRole) || false;
  };

  // ACTIVE ROUTE
  const isActive = (href) => {
    if (href === "/dashboard") {
      return pathname === href;
    }

    return pathname === href || pathname.startsWith(href + "/");
  };

  // AUTOMATICALLY EXPAND CURRENT MENU
  useEffect(() => {
    const activeMenus = {};

    navigation.forEach((group) => {
      group.items.forEach((item) => {
        const visibleChildren = item.children?.filter(hasAccess) || [];

        if (
          visibleChildren.some((child) => isActive(child.href))
        ) {
          activeMenus[item.href] = true;
        }
      });
    });

    setExpandedMenus((previous) => ({
      ...previous,
      ...activeMenus,
    }));
  }, [pathname, userRole]);

  // TOGGLE SUBMENU
  const toggleMenu = (href) => {
    setExpandedMenus((previous) => ({
      ...previous,
      [href]: !previous[href],
    }));
  };

  // CLOSE MOBILE SIDEBAR
  const closeSidebar = () => {
    onClose?.();
  };

  return (
    <>
      {/* MOBILE OVERLAY */}
      {open && (
        <div
          onClick={closeSidebar}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-50
          flex w-[260px] flex-col
          border-r border-gray-200 bg-white
          transition-transform duration-300
          lg:translate-x-0
          ${open ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {/* BRAND */}
        <div className="flex h-[76px] shrink-0 items-center justify-between border-b border-gray-100 px-6">
          <Link
            href="/dashboard"
            onClick={closeSidebar}
            className="flex items-center gap-3"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Clock3 size={22} />
            </div>

            <div>
              <h2 className="text-lg font-bold text-gray-900">
                Attendify
              </h2>

              <p className="text-[11px] text-gray-400">
                Workforce Management
              </p>
            </div>
          </Link>

          <button
            onClick={closeSidebar}
            className="text-gray-400 lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        {/* NAVIGATION */}
        <nav className="flex-1 space-y-7 overflow-y-auto px-4 py-7">
          {navigation.map((group) => {
            const visibleItems = group.items.filter(hasAccess);

            if (!visibleItems.length) return null;

            return (
              <div key={group.title}>
                <p className="mb-3 px-3 text-[10px] font-bold tracking-[1.5px] text-gray-400">
                  {group.title}
                </p>

                <div className="space-y-1">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;

                    const hasChildren = !!item.children?.length;

                    const visibleChildren =
                      item.children?.filter(hasAccess) || [];

                    const expanded = expandedMenus[item.href];

                    const active = isActive(item.href);

                    const childActive = visibleChildren.some(
                      (child) => isActive(child.href)
                    );

                    return (
                      <div key={item.href}>
                        {/* PARENT MENU */}
                        <div
                          className={`
                            flex items-center rounded-xl transition-all
                            ${
                              active || childActive
                                ? "bg-blue-50 text-blue-700"
                                : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
                            }
                          `}
                        >
                          <Link
                            href={item.href}
                            onClick={closeSidebar}
                            className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 text-sm font-medium"
                          >
                            <Icon
                              size={19}
                              strokeWidth={1.9}
                              className="shrink-0"
                            />

                            <span className="truncate">
                              {item.label}
                            </span>
                          </Link>

                          {hasChildren && visibleChildren.length > 0 && (
                            <button
                              type="button"
                              onClick={() => toggleMenu(item.href)}
                              className="px-3 py-3"
                              aria-label={`Toggle ${item.label}`}
                              aria-expanded={!!expanded}
                            >
                              <ChevronDown
                                size={16}
                                className={`transition-transform duration-200 ${
                                  expanded ? "rotate-180" : ""
                                }`}
                              />
                            </button>
                          )}
                        </div>

                        {/* SUBMENU */}
                        {hasChildren &&
                          expanded &&
                          visibleChildren.length > 0 && (
                            <div className="ml-5 mt-1 space-y-1 border-l border-gray-200 pl-3">
                              {visibleChildren.map((child) => {
                                const ChildIcon = child.icon;

                                const childIsActive = isActive(child.href);

                                return (
                                  <Link
                                    key={child.href}
                                    href={child.href}
                                    onClick={closeSidebar}
                                    className={`
                                      flex items-center gap-2.5 rounded-lg
                                      px-3 py-2.5 text-[12px] font-medium
                                      transition-all
                                      ${
                                        childIsActive
                                          ? "bg-blue-50 text-blue-700"
                                          : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
                                      }
                                    `}
                                  >
                                    <ChildIcon
                                      size={15}
                                      strokeWidth={1.9}
                                      className="shrink-0"
                                    />

                                    <span>{child.label}</span>

                                    {childIsActive && (
                                      <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-600" />
                                    )}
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
            );
          })}
        </nav>

        {/* FOOTER */}
        <div className="shrink-0 border-t border-gray-100 p-4">
          <div className="rounded-xl bg-gray-50 p-3">
            <p className="text-xs font-semibold text-gray-700">
              Attendance Management
            </p>

            <p className="mt-1 text-[11px] text-gray-400">
              Version 1.0.0
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
