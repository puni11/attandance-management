"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
  QrCode,
  History,
  FileClock,
  FileText,
  ShieldCheck,
  ClipboardCheck,
  MoreHorizontal,
  ChevronUp,
  User2,
  User2Icon,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/* Design tokens: pastel bar, dark "current" pill, white round accents */
/* ------------------------------------------------------------------ */
const INK = "#1C1C1E";
const MUTED = "#6f6f68";
const BAR = "#E9E2F5"; // soft lavender
const SOFT = "#F5F4F0";

const MAX_VISIBLE = 5; // items shown in the dock before "More"

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* `short` = label in the dock, `label` = label in popovers            */
/* `priority` decides which 5 items get a dock slot (lower = first)    */
/* ------------------------------------------------------------------ */
const navigation = [
  {
    label: "Home",
    short: "Home",
    href: "/dashboard",
    icon: LayoutDashboard,
    priority: 1,
    roles: ["employee", "manager", "hr", "admin"],
  },
  {
    label: "People",
    short: "People",
    href: "/dashboard/employees",
    icon: Users,
    priority: 4,
    roles: ["manager", "hr", "admin"],
  },
  {
    label: "Departments",
    short: "Teams",
    href: "/dashboard/departments",
    icon: Building2,
    priority: 9,
    roles: ["hr", "admin"],
  },
  {
    label: "Attendance",
    short: "Attendance",
    href: "/dashboard/attendance",
    icon: CalendarCheck,
    priority: 2,
    roles: ["employee", "manager", "hr", "admin"],
    children: [
      {
        label: "Overview",
        href: "/dashboard/attendance",
        icon: CalendarCheck,
        roles: ["employee", "manager", "hr", "admin"],
      },
      {
        label: "History",
        href: "/dashboard/attendance/history",
        icon: History,
        roles: ["employee", "manager", "hr", "admin"],
      },
      {
        label: "Request late arrival",
        href: "/dashboard/attendance/late-arrival",
        icon: Clock3,
        roles: ["employee", "manager", "hr", "admin"],
      },
      {
        label: "Review late arrivals",
        href: "/dashboard/attendance/late-approvals",
        icon: Clock10,
        roles: ["manager", "hr", "admin"],
      },
      {
        label: "Colleague",
        href: "/dashboard/colleague",
        icon: User2,
        roles: ["employee", "manager", "hr", "admin"],
      },
      {
        label: "Team Tree",
        href: "/dashboard/team",
        icon: User2Icon,
        roles: ["manager"],
      },
    ],
  },
  {
    label: "Corrections",
    short: "Corrections",
    href: "/dashboard/attendance/corrections",
    icon: ClipboardCheck,
    priority: 5,
    roles: ["employee", "manager", "hr", "admin"],
    children: [
      {
        label: "Overview",
        href: "/dashboard/attendance/corrections",
        icon: ClipboardCheck,
        roles: ["employee", "manager", "hr", "admin"],
      },
      {
        label: "Request a correction",
        href: "/dashboard/attendance/corrections/request",
        icon: FileClock,
        roles: ["employee", "manager", "hr", "admin"],
      },
      {
        label: "Recover a correction",
        href: "/dashboard/attendance/corrections/recovery",
        icon: History,
        roles: ["manager", "hr", "admin"],
      },
    ],
  },
  {
    label: "Review attendance",
    short: "Review",
    href: "/dashboard/attendance/review",
    icon: ClipboardCheck,
    priority: 6,
    roles: ["manager", "hr", "admin"],
  },
  {
    label: "Reports",
    short: "Reports",
    href: "/dashboard/attendance/reports",
    icon: FileText,
    priority: 7,
    roles: ["manager", "hr", "admin"],
  },
  {
    label: "Activity log",
    short: "Activity",
    href: "/dashboard/attendance/audit-logs",
    icon: ShieldCheck,
    priority: 10,
    roles: ["hr", "admin"],
  },
  {
    label: "Time off",
    short: "Time off",
    href: "/dashboard/leaves",
    icon: ClipboardList,
    priority: 3,
    roles: ["employee", "manager", "hr", "admin"],
    children: [
      {
        label: "Overview",
        href: "/dashboard/leaves",
        icon: ClipboardList,
        roles: ["employee", "manager", "hr", "admin"],
      },
      {
        label: "Approvals",
        href: "/dashboard/leaves/approvals",
        icon: ClipboardCheck,
        roles: ["manager", "admin"],
      },
    ],
  },
  {
    label: "Holidays",
    short: "Holidays",
    href: "/dashboard/holidays",
    icon: CalendarDays,
    priority: 8,
    roles: ["employee", "manager", "hr", "admin"],
  },
  {
    label: "Settings",
    short: "Settings",
    href: "/dashboard/settings",
    icon: Settings,
    priority: 11,
    roles: ["hr", "admin"],
  },
];

const FOCUS = "focus-visible:ring-2 focus-visible:ring-[#1C1C1E]/50";

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */
export default function DashboardBottomNav({ user }) {
  const pathname = usePathname();
  const userRole = user?.role?.toLowerCase();

  // Which popover is open: an item's href, "more", or null
  const [openKey, setOpenKey] = useState(null);
  const rootRef = useRef(null);

  const hasAccess = (entry) => entry.roles?.includes(userRole) || false;

  /* Visible items with their visible children, split into dock + more */
  const { dockItems, moreItems } = useMemo(() => {
    const visible = navigation
      .filter(hasAccess)
      .map((item) => ({
        ...item,
        children: item.children?.filter(hasAccess) ?? [],
      }));

    const byPriority = [...visible].sort((a, b) => a.priority - b.priority);
    const dockSet = new Set(
      (visible.length > MAX_VISIBLE ? byPriority.slice(0, MAX_VISIBLE) : byPriority).map(
        (item) => item.href
      )
    );

    return {
      dockItems: byPriority.filter((item) => dockSet.has(item.href)),
      moreItems: visible.filter((item) => !dockSet.has(item.href)),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userRole]);

  /* Longest-match routing so nested pages highlight the right item */
  const isMatch = (href) => {
    if (href === "/dashboard") return pathname === href;
    return pathname === href || pathname.startsWith(href + "/");
  };

  const { activeOwner, activeHref } = useMemo(() => {
    const all = [...dockItems, ...moreItems];
    let best = { owner: null, href: "" };

    all.forEach((item) => {
      const leaves = item.children.length ? item.children : [item];
      leaves.forEach((leaf) => {
        if (isMatch(leaf.href) && leaf.href.length > best.href.length) {
          best = { owner: item.href, href: leaf.href };
        }
      });
    });

    return { activeOwner: best.owner, activeHref: best.href };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, dockItems, moreItems]);

  const moreIsActive = moreItems.some((item) => item.href === activeOwner);

  /* Close on route change, outside tap, and Escape */
  useEffect(() => setOpenKey(null), [pathname]);

  useEffect(() => {
    if (!openKey) return;

    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpenKey(null);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpenKey(null);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openKey]);

  const toggle = (key) => setOpenKey((current) => (current === key ? null : key));

  const openItem = dockItems.find((item) => item.href === openKey);

  /* ---------------------------------------------------------------- */
  /* Pieces                                                            */
  /* ---------------------------------------------------------------- */
  const renderSubLink = (child) => {
    const Icon = child.icon;
    const current = child.href === activeHref;

    return (
      <Link
        key={child.href}
        href={child.href}
        aria-current={current ? "page" : undefined}
        className={`flex h-12 items-center gap-3 rounded-full px-2 pr-4 text-[14px] font-medium outline-none transition-colors ${FOCUS} ${
          current ? "bg-[#1C1C1E] text-white" : "text-[#1C1C1E] hover:bg-[#F5F4F0]"
        }`}
      >
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
          style={{ background: current ? "rgba(255,255,255,0.14)" : SOFT }}
        >
          <Icon size={17} strokeWidth={1.9} />
        </span>
        <span className="truncate">{child.label}</span>
      </Link>
    );
  };

  const renderPopover = (title, id, children) => (
    // Wrapper centers the card with flexbox, so the animation never touches X
    <div className="pointer-events-none absolute inset-x-0 bottom-full mb-3 flex justify-center">
      <div
        id={id}
        role="menu"
        aria-label={title}
        className="dock-popover pointer-events-auto max-h-[60vh] w-[min(340px,calc(100vw-24px))] overflow-y-auto rounded-[28px] bg-white p-2.5 shadow-[0_16px_48px_rgba(28,28,30,0.18)]"
      >
        <p className="px-3 pb-1.5 pt-2 text-xs font-medium" style={{ color: MUTED }}>
          {title}
        </p>
        <div className="space-y-0.5">{children}</div>
      </div>
    </div>
  );

  return (
    <>
      <style>{`
        @keyframes dock-pop {
          from { opacity: 0; transform: translateY(10px) scale(.96); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        .dock-popover {
          transform-origin: bottom center;
          animation: dock-pop .2s cubic-bezier(.2, .8, .2, 1) both;
          will-change: transform, opacity;
        }
        @media (prefers-reduced-motion: reduce) { .dock-popover { animation: none; } }
      `}</style>

      <nav
        aria-label="Main"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-3 py-2 lg:hidden"
        style={{ paddingBottom: "max(14px, env(safe-area-inset-bottom))" }}
      >
        <div ref={rootRef} className="pointer-events-auto relative max-w-full">
          {/* SUBMENU POPOVER */}
          {openItem &&
            openItem.children.length > 0 &&
            renderPopover(
              openItem.label,
              "dock-submenu",
              openItem.children.map((child) => renderSubLink(child))
            )}

          {/* MORE POPOVER */}
          {openKey === "more" &&
            renderPopover(
              "More",
              "dock-more",
              moreItems.map((item) =>
                !item.children.length ? (
                  renderSubLink(item)
                ) : (
                  <div key={item.href} className="pb-1 pt-2">
                    <p className="px-3 pb-1 text-xs font-medium" style={{ color: MUTED }}>
                      {item.label}
                    </p>
                    {item.children.map((child) => renderSubLink(child))}
                  </div>
                )
              )
            )}

          {/* DOCK */}
          <div
            className="flex items-center gap-1 rounded-full p-2.5 shadow-[0_10px_32px_rgba(28,28,30,0.16)]"
            style={{ background: BAR }}
          >
            {dockItems.map((item) => {
              const Icon = item.icon;
              const hasChildren = item.children.length > 0;
              const active = item.href === activeOwner;
              const open = openKey === item.href;

              const classes =
                `flex h-11 items-center justify-center rounded-full text-[13px] font-medium outline-none transition-all duration-200 ${FOCUS} ` +
                (active ? "gap-2 px-4" : "w-11 hover:bg-white/60");

              const style = {
                background: active ? INK : undefined,
                color: active ? "#fff" : MUTED,
              };

              const content = (
                <>
                  <Icon size={20} strokeWidth={active ? 2.1 : 1.8} className="shrink-0" />
                  {active ? (
                    <span className="whitespace-nowrap">{item.short}</span>
                  ) : (
                    <span className="sr-only">{item.label}</span>
                  )}
                </>
              );

              return hasChildren ? (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => toggle(item.href)}
                  aria-haspopup="menu"
                  aria-expanded={open}
                  aria-controls="dock-submenu"
                  aria-label={item.label}
                  className={classes}
                  style={style}
                >
                  {content}
                  {active && (
                    <ChevronUp
                      size={14}
                      className={`shrink-0 transition-transform duration-200 ${
                        open ? "" : "rotate-180"
                      }`}
                    />
                  )}
                </button>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  aria-label={item.label}
                  className={classes}
                  style={style}
                >
                  {content}
                </Link>
              );
            })}

            {moreItems.length > 0 && (
              <button
                type="button"
                onClick={() => toggle("more")}
                aria-haspopup="menu"
                aria-expanded={openKey === "more"}
                aria-controls="dock-more"
                aria-label="More"
                className={`flex h-11 w-11 items-center justify-center rounded-full outline-none transition-colors ${FOCUS}`}
                style={{
                  background: openKey === "more" || moreIsActive ? INK : "#fff",
                  color: openKey === "more" || moreIsActive ? "#fff" : INK,
                }}
              >
                <MoreHorizontal size={20} strokeWidth={1.9} />
              </button>
            )}
          </div>
        </div>
      </nav>
    </>
  );
}