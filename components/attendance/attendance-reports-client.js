"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarClock,
  CalendarOff,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Clock3,
  Download,
  LogOut,
  RefreshCw,
  Search,
  UserX,
  Wallet,
  X,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const FILTERS = [
  { value: "all", label: "All" },
  { value: "present", label: "Present" },
  { value: "late", label: "Late" },
  { value: "half_day", label: "Half day" },
  { value: "half_day_leave", label: "Half-day leave" },
  { value: "absent", label: "Absent" },
  { value: "incomplete", label: "Not checked out" },
  { value: "on_leave", label: "On leave" },
  { value: "not_marked", label: "Not marked yet" },
  { value: "holiday", label: "Holiday" },
  { value: "weekly_off", label: "Weekly off" },
  { value: "negative_balance", label: "Negative leave balance" },
];

const PERIODS = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "custom", label: "Custom" },
];

const STATUS_LABELS = {
  present: "Present",
  late: "Late",
  half_day: "Half day",
  half_day_leave: "Half-day leave",
  absent: "Absent",
  on_leave: "On leave",
  holiday: "Holiday",
  weekly_off: "Weekly off",
  not_marked: "Not marked yet",
  non_working: "Non-working",
  incomplete: "Not checked out",
};

const STATUS_STYLES = {
  present: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  late: "bg-amber-50 text-amber-700 ring-amber-600/20",
  half_day: "bg-orange-50 text-orange-700 ring-orange-600/20",
  half_day_leave: "bg-teal-50 text-teal-700 ring-teal-600/20",
  absent: "bg-rose-50 text-rose-700 ring-rose-600/20",
  on_leave: "bg-sky-50 text-sky-700 ring-sky-600/20",
  holiday: "bg-violet-50 text-violet-700 ring-violet-600/20",
  weekly_off: "bg-[#EFEEE8] text-[#66655D] ring-slate-500/20",
  not_marked: "bg-[#F8F7F2] text-[#85847C] ring-slate-400/20",
  non_working: "bg-[#EFEEE8] text-[#66655D] ring-slate-500/20",
  incomplete: "bg-yellow-50 text-yellow-800 ring-yellow-600/20",
};

// Used for the per-employee day strip and the distribution bar
const STATUS_DOT = {
  present: "bg-emerald-500",
  late: "bg-amber-400",
  half_day: "bg-orange-500",
  half_day_leave: "bg-teal-400",
  absent: "bg-rose-500",
  on_leave: "bg-sky-500",
  holiday: "bg-violet-400",
  weekly_off: "bg-[#E5E3DA]",
  not_marked: "bg-slate-300",
  non_working: "bg-[#E5E3DA]",
  incomplete: "bg-yellow-400",
};

const WORKING_STATUSES = [
  "present",
  "late",
  "half_day",
  "incomplete",
  "half_day_leave",
  "on_leave",
  "absent",
  "not_marked",
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function toKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseKey(value) {
  return new Date(`${value}T00:00:00`);
}

function formatMinutes(value) {
  const minutes = Number(value || 0);
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

function formatTime(value) {
  if (!value) return "—";
  const [hours, minutes] = value.split(":");
  const hour = Number(hours);
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${minutes} ${suffix}`;
}

function formatDate(value, withWeekday = false) {
  if (!value) return "—";
  return parseKey(value).toLocaleDateString("en-IN", {
    ...(withWeekday ? { weekday: "short" } : {}),
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getStatus(employee, day) {
  if (day?.attendance && !day.attendance.checkOut) return "incomplete";
  return day?.status || employee?.status || "not_marked";
}

const HALF_DAY_REASONS = {
  LATE_ARRIVAL: "Late arrival",
  EARLY_CHECKOUT: "Early checkout",
  APPROVED_HALF_DAY_LEAVE: "Approved half-day leave",
  LESS_THAN_390_MINUTES: "Early checkout",
};

function getHalfDayReason(attendance) {
  if (!attendance) return "—";
  if (attendance.isLateArrivalHalfDay) return "Late arrival";
  if (attendance.isEarlyCheckoutHalfDay) return "Early checkout";
  if (attendance.isApprovedHalfDayLeave) return "Approved half-day leave";
  if (!attendance.halfDayReason) return "—";
  return HALF_DAY_REASONS[attendance.halfDayReason] || attendance.halfDayReason;
}

function getDayNote(day) {
  const parts = [];
  if (day.leave) {
    const type = day.leave.type === "half_day" ? "Half-day leave" : "Leave";
    const period = day.leave.halfDayPeriod
      ? ` (${String(day.leave.halfDayPeriod).replaceAll("_", " ")})`
      : "";
    parts.push(`${type}${period}${day.leave.status ? ` · ${day.leave.status}` : ""}`);
  }
  if (day.attendance?.isSaturdayWfh) parts.push("Saturday WFH");
  return parts.join(" · ") || "—";
}

function initials(name) {
  return (name || "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

// Quotes the value and neutralises spreadsheet formulas (=, +, -, @)
function escapeCsv(value) {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text))) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function downloadCsv(rows, startDate, endDate) {
  const headers = [
    "Employee Code",
    "Employee Name",
    "Email",
    "Department",
    "Date",
    "Status",
    "Half Day Reason",
    "Check In",
    "Check Out",
    "Worked Hours",
    "Required Hours",
    "Attendance Mode",
    "Half Day Leave Deducted",
    "Annual Leave Total",
    "Annual Leave Used",
    "Annual Leave Balance",
  ];

  const data = [];

  rows.forEach((employee) => {
    (employee.days || []).forEach((day) => {
      const attendance = day.attendance;
      const balance = employee.annualLeaveBalance;

      data.push([
        employee.employeeCode,
        employee.employeeName,
        employee.email,
        employee.departmentName,
        day.date,
        STATUS_LABELS[getStatus(employee, day)] || day.status,
        getHalfDayReason(attendance),
        attendance?.checkIn || "",
        attendance?.checkOut || "",
        attendance ? formatMinutes(attendance.workedMinutes) : "",
        attendance?.requiredWorkingMinutes == null
          ? ""
          : formatMinutes(attendance.requiredWorkingMinutes),
        attendance?.isSaturdayWfh ? "Saturday WFH" : attendance?.mode || "",
        attendance?.halfDayLeaveDeducted || 0,
        balance?.total ?? "",
        balance?.used ?? "",
        balance?.balance ?? "",
      ]);
    });
  });

  const csv = [
    headers.map(escapeCsv).join(","),
    ...data.map((line) => line.map(escapeCsv).join(",")),
  ].join("\n");

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = `attendance-report-${startDate}-to-${endDate}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  // Revoking immediately can cancel the download in some browsers
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getPreviousRange(start, end) {
  if (!start || !end) return { start: "", end: "" };

  const startDate = parseKey(start);
  const endDate = parseKey(end);
  const days = Math.round((endDate - startDate) / 86400000) + 1;

  const previousEnd = new Date(startDate);
  previousEnd.setDate(previousEnd.getDate() - 1);

  const previousStart = new Date(previousEnd);
  previousStart.setDate(previousStart.getDate() - days + 1);

  return { start: toKey(previousStart), end: toKey(previousEnd) };
}

function getPeriodRange(type, selectedDate, customStart, customEnd) {
  const date = parseKey(selectedDate);

  if (type === "custom") return { start: customStart, end: customEnd };
  if (type === "daily") return { start: selectedDate, end: selectedDate };

  if (type === "weekly") {
    const day = date.getDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;

    const monday = new Date(date);
    monday.setDate(date.getDate() + mondayOffset);

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    return { start: toKey(monday), end: toKey(sunday) };
  }

  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  return { start: toKey(first), end: toKey(last) };
}

function shiftDate(type, value, direction) {
  const date = parseKey(value);

  if (type === "daily") date.setDate(date.getDate() + direction);
  if (type === "weekly") date.setDate(date.getDate() + direction * 7);
  if (type === "monthly") {
    date.setDate(1); // avoids skipping months when the day is 29–31
    date.setMonth(date.getMonth() + direction);
  }

  return toKey(date);
}

function difference(current, previous) {
  return Number(current || 0) - Number(previous || 0);
}

function useDebounced(value, delay = 400) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

/* ------------------------------------------------------------------ */
/* Small components                                                    */
/* ------------------------------------------------------------------ */

function StatusBadge({ status, label }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-[10px] px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
        STATUS_STYLES[status] || STATUS_STYLES.non_working
      }`}
    >
      {label || STATUS_LABELS[status] || status || "Unknown"}
    </span>
  );
}

function SummaryCard({ title, value, description, icon: Icon, tone, cardTone, comparison, inverse }) {
  const change = comparison == null ? null : Number(comparison);
  const good = change === null || change === 0 ? null : inverse ? change < 0 : change > 0;

  return (
    <div className={`relative min-h-[126px] rounded-[22px] border border-transparent p-5 shadow-none ${cardTone || "bg-white"}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-[#66655D]">{title}</p>
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/45 text-[#68685F]">
          <Icon size={17} strokeWidth={1.7} />
        </span>
      </div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
        <p className="text-[29px] font-normal leading-tight tabular-nums tracking-tight text-[#252521]">{value ?? 0}</p>
        {change !== null && change !== 0 && (
          <span className={`text-xs font-medium tabular-nums ${good ? "text-emerald-700" : "text-rose-700"}`}>
            {change > 0 ? "+" : "−"}{Math.abs(Number.isInteger(change) ? change : Number(change.toFixed(1)))} vs prev.
          </span>
        )}
        {change === 0 && <span className="text-xs text-[#85847C]">No change</span>}
      </div>
      <p className="mt-1 text-xs text-[#77766E]">{description}</p>
    </div>
  );
}

function Delta({ value, inverse }) {
  if (!value) return null;
  const good = inverse ? value < 0 : value > 0;
  return (
    <span className={`ml-1.5 text-[11px] font-medium ${good ? "text-emerald-600" : "text-rose-600"}`}>
      {value > 0 ? "+" : "−"}
      {Math.abs(value)}
    </span>
  );
}

function SortHeader({ label, field, sort, onSort, align = "left" }) {
  const active = sort.field === field;
  const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;

  return (
    <th
      className="px-4 py-3 font-medium"
      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        onClick={() => onSort(field)}
        className={`inline-flex items-center gap-1.5 rounded hover:text-[#252521] focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-400 ${
          active ? "text-[#252521]" : ""
        } ${align === "right" ? "flex-row-reverse" : ""}`}
      >
        {label}
        <Icon size={12} className={active ? "" : "opacity-40"} />
      </button>
    </th>
  );
}

function DayStrip({ employee }) {
  const days = employee.days || [];
  if (!days.length) return <span className="text-[#C7C4B8]">—</span>;
  if (days.length === 1) {
    return <StatusBadge status={getStatus(employee, days[0])} />;
  }

  return (
    <div className="flex flex-wrap gap-[3px]" style={{ maxWidth: 190 }}>
      {days.map((day) => {
        const status = getStatus(employee, day);
        return (
          <span
            key={day.date}
            title={`${formatDate(day.date, true)} · ${STATUS_LABELS[status] || status}`}
            className={`h-3 w-3 rounded-[3px] ${STATUS_DOT[status] || STATUS_DOT.non_working}`}
          />
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

export default function AttendanceReportsClient({ initialDate, role }) {
  const [periodType, setPeriodType] = useState("daily");
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [customStart, setCustomStart] = useState(initialDate);
  const [customEnd, setCustomEnd] = useState(initialDate);

  const [compareEnabled, setCompareEnabled] = useState(false);
  const [departmentId, setDepartmentId] = useState("");
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [sort, setSort] = useState({ field: "name", dir: "asc" });
  const [expandedEmployees, setExpandedEmployees] = useState({});

  const [departments, setDepartments] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const debouncedSearch = useDebounced(search);
  const requestRef = useRef(0);
  const abortRef = useRef(null);

  const range = useMemo(
    () => getPeriodRange(periodType, selectedDate, customStart, customEnd),
    [periodType, selectedDate, customStart, customEnd]
  );

  const previousRange = useMemo(
    () => getPreviousRange(range.start, range.end),
    [range.start, range.end]
  );

  const loadDepartments = useCallback(async () => {
    if (role === "manager") return;

    try {
      const response = await fetch("/api/departments", { cache: "no-store" });
      const result = await response.json();
      if (response.ok && result.success) setDepartments(result.departments || []);
    } catch (err) {
      console.error("Departments load error:", err);
    }
  }, [role]);

  const loadReport = useCallback(async () => {
    if (!range.start || !range.end || range.start > range.end) {
      setError("End date must be on or after the start date.");
      setLoading(false);
      return;
    }

    const spanDays = Math.round((parseKey(range.end) - parseKey(range.start)) / 86400000) + 1;
    if (spanDays > 366) {
      setError("The date range can’t be longer than 366 days.");
      setLoading(false);
      return;
    }

    // Cancel any in-flight request so a slow old response can't overwrite a newer one
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestRef.current;

    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        startDate: range.start,
        endDate: range.end,
      });

      if (departmentId) params.set("departmentId", departmentId);
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());

      if (compareEnabled) {
        params.set("compareStartDate", previousRange.start);
        params.set("compareEndDate", previousRange.end);
      }

      const response = await fetch(`/api/attendance/reports?${params.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Could not load the report.");
      }

      if (requestId !== requestRef.current) return;
      setReport(result);
      setExpandedEmployees({});
    } catch (err) {
      if (err.name === "AbortError") return;
      if (requestId !== requestRef.current) return;
      setError(err.message || "Something went wrong. Try refreshing.");
      setReport(null);
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [
    range.start,
    range.end,
    departmentId,
    debouncedSearch,
    compareEnabled,
    previousRange.start,
    previousRange.end,
  ]);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  useEffect(() => {
    loadReport();
    return () => abortRef.current?.abort();
  }, [loadReport]);

  const employees = report?.employees || [];
  const counts = report?.counts || {};
  const previousCounts = report?.comparison?.counts || {};

  /* ----- derived data ----- */

  const filterCounts = useMemo(() => {
    const result = { all: employees.length };
    for (const employee of employees) {
      const statuses = new Set((employee.days || []).map((day) => getStatus(employee, day)));
      for (const status of statuses) result[status] = (result[status] || 0) + 1;
      if (Number(employee.annualLeaveBalance?.balance) < 0) {
        result.negative_balance = (result.negative_balance || 0) + 1;
      }
    }
    return result;
  }, [employees]);

  // Day-level totals across everyone: drives the distribution bar and rate
  const dayTotals = useMemo(() => {
    const totals = {};
    for (const employee of employees) {
      for (const day of employee.days || []) {
        const status = getStatus(employee, day);
        totals[status] = (totals[status] || 0) + 1;
      }
    }
    return totals;
  }, [employees]);

  const trackedDays = WORKING_STATUSES.reduce((sum, key) => sum + (dayTotals[key] || 0), 0);
  const attendedDays = ["present", "late", "half_day", "incomplete"].reduce(
    (sum, key) => sum + (dayTotals[key] || 0),
    0
  );
  // Leave and not-yet-marked days are left out: they are neither attended nor missed
  const expectedDays = attendedDays + (dayTotals.absent || 0);
  const attendanceRate = expectedDays ? Math.round((attendedDays / expectedDays) * 100) : null;

  const previousByEmployee = useMemo(
    () => new Map((report?.comparison?.employees || []).map((e) => [e.employeeId, e.counts || {}])),
    [report]
  );

  const visibleEmployees = useMemo(() => {
    let list;
    if (activeFilter === "all") {
      list = [...employees];
    } else if (activeFilter === "negative_balance") {
      list = employees.filter((e) => Number(e.annualLeaveBalance?.balance) < 0);
    } else {
      list = employees.filter((employee) =>
        (employee.days || []).some((day) => getStatus(employee, day) === activeFilter)
      );
    }

    const value = (employee) => {
      const c = employee.counts || {};
      switch (sort.field) {
        case "present": return Number(c.present || 0);
        case "late": return Number(c.late || 0);
        case "halfDay": return Number(c.halfDay || 0);
        case "absent": return Number(c.absent || 0);
        case "onLeave": return Number(c.onLeave || 0);
        case "deducted": return Number(c.automaticHalfDayLeaveDeducted || 0);
        case "balance": return Number(employee.annualLeaveBalance?.balance ?? -Infinity);
        case "department": return (employee.departmentName || "").toLowerCase();
        default: return (employee.employeeName || "").toLowerCase();
      }
    };

    list.sort((a, b) => {
      const x = value(a);
      const y = value(b);
      const result = typeof x === "string" ? x.localeCompare(y) : x - y;
      return sort.dir === "asc" ? result : -result;
    });

    return list;
  }, [employees, activeFilter, sort]);

  const allExpanded =
    visibleEmployees.length > 0 &&
    visibleEmployees.every((employee) => expandedEmployees[employee.employeeId]);

  /* ----- summary cards ----- */

  const summary = [
    { title: "Present", value: counts.present, description: "On-time attendance", icon: CheckCircle2, tone: "bg-emerald-100 text-emerald-700", cardTone: "bg-[#E8F1D9]", comparison: difference(counts.present, previousCounts.present) },
    { title: "Late", value: counts.late, description: "Checked in after office start", icon: Clock3, tone: "bg-amber-100 text-amber-700", cardTone: "bg-[#FBE9D9]", inverse: true, comparison: difference(counts.late, previousCounts.late) },
    { title: "Absent", value: counts.absent, description: "Working day with no attendance", icon: UserX, tone: "bg-rose-100 text-rose-700", cardTone: "bg-[#F5E2E1]", inverse: true, comparison: difference(counts.absent, previousCounts.absent) },
    { title: "On leave", value: counts.onLeave, description: "Approved full-day leave", icon: CalendarOff, tone: "bg-sky-100 text-sky-700", cardTone: "bg-[#E1F1E9]", comparison: difference(counts.onLeave, previousCounts.onLeave) },
    { title: "Not checked out", value: counts.incomplete, description: "Includes people still working today", icon: LogOut, tone: "bg-yellow-100 text-yellow-800", cardTone: "bg-[#F2EBD7]", inverse: true, comparison: difference(counts.incomplete, previousCounts.incomplete) },
    { title: "Half day", value: counts.halfDay, description: "All half-day records", icon: AlertTriangle, tone: "bg-orange-100 text-orange-700", cardTone: "bg-[#F9E7DA]", inverse: true, comparison: difference(counts.halfDay, previousCounts.halfDay) },
    { title: "Early checkout", value: counts.halfDayDueToEarlyCheckout, description: "Worked under 390 minutes", icon: LogOut, tone: "bg-orange-100 text-orange-700", cardTone: "bg-[#F9E7DA]", inverse: true, comparison: difference(counts.halfDayDueToEarlyCheckout, previousCounts.halfDayDueToEarlyCheckout) },
    { title: "Late-arrival half day", value: counts.halfDayDueToLateArrival, description: "Marked at check-in", icon: Clock3, tone: "bg-orange-100 text-orange-700", cardTone: "bg-[#F9E7DA]", inverse: true, comparison: difference(counts.halfDayDueToLateArrival, previousCounts.halfDayDueToLateArrival) },
    { title: "Approved half-day leave", value: counts.approvedHalfDayLeave, description: "Planned, not deducted automatically", icon: CalendarClock, tone: "bg-teal-100 text-teal-700", cardTone: "bg-[#DFF0E9]", comparison: difference(counts.approvedHalfDayLeave, previousCounts.approvedHalfDayLeave) },
    { title: "Leave deducted", value: `${Number(counts.automaticHalfDayLeaveDeducted || 0).toFixed(1)} days`, description: "From automatic half days", icon: Wallet, tone: "bg-rose-100 text-rose-700", cardTone: "bg-[#F5E2E1]", inverse: true, comparison: difference(counts.automaticHalfDayLeaveDeducted, previousCounts.automaticHalfDayLeaveDeducted) },
  ];

  const periodLabel = PERIODS.find((p) => p.value === periodType)?.label || "";

  /* ----- handlers ----- */

  function toggleEmployee(id) {
    setExpandedEmployees((current) => ({ ...current, [id]: !current[id] }));
  }

  function toggleAll() {
    if (allExpanded) {
      setExpandedEmployees({});
    } else {
      setExpandedEmployees(
        Object.fromEntries(visibleEmployees.map((employee) => [employee.employeeId, true]))
      );
    }
  }

  function handleSort(field) {
    setSort((current) =>
      current.field === field
        ? { field, dir: current.dir === "asc" ? "desc" : "asc" }
        : { field, dir: field === "name" || field === "department" ? "asc" : "desc" }
    );
  }

  function setPeriod(value) {
    setPeriodType(value);
    if (value === "custom") {
      setCustomStart(range.start || selectedDate);
      setCustomEnd(range.end || selectedDate);
    }
  }

  function goToToday() {
    setSelectedDate(initialDate);
    if (periodType === "custom") {
      setCustomStart(initialDate);
      setCustomEnd(initialDate);
    }
  }

  const hasActiveFilters = Boolean(search || departmentId || activeFilter !== "all");

  function clearFilters() {
    setSearch("");
    setDepartmentId("");
    setActiveFilter("all");
  }

  const inputClass =
    "w-full rounded-[13px] border border-[#E8E5DC] bg-[#FAF9F6] px-3 py-2 text-sm text-[#30302A] outline-none transition focus:border-[#B9B5A8] focus:ring-2 focus:ring-[#E8E5DC]";

  /* ----- render ----- */

  return (
    <div className="mx-auto space-y-5 bg-[#F4F3EF] p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-[34px] font-normal leading-tight tracking-[-0.04em] text-[#252521] sm:text-[42px]">
            Attendance reports
          </h1>
          <p className="mt-2 text-sm text-[#85847C]">
            Review who attended, who was late and how leave balances changed.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadReport}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-full border border-[#252521] bg-[#252521] px-5 py-3 text-sm font-semibold text-white shadow-none transition hover:bg-[#41413B] disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => downloadCsv(visibleEmployees, range.start, range.end)}
            disabled={!visibleEmployees.length || loading}
            className="inline-flex items-center gap-2 rounded-full bg-[#252521] px-5 py-3 text-sm font-semibold text-white shadow-none transition hover:bg-[#41413B] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={15} />
            Export CSV
          </button>
        </div>
      </div>

      {/* Period + filters toolbar */}
      <div className="rounded-[26px] border border-white bg-white p-5 shadow-[0_2px_12px_rgba(37,37,33,0.025)] sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="tablist"
              aria-label="Report period"
              className="inline-flex rounded-[14px] bg-[#EFEEE8] p-1"
            >
              {PERIODS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  role="tab"
                  aria-selected={periodType === item.value}
                  onClick={() => setPeriod(item.value)}
                  className={`rounded-[10px] px-3.5 py-1.5 text-sm font-medium transition ${
                    periodType === item.value
                      ? "bg-[#FFFEFA] text-[#252521] shadow-[0_2px_10px_rgba(45,42,32,0.05)]"
                      : "text-[#85847C] hover:text-[#30302A]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {periodType !== "custom" && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedDate((d) => shiftDate(periodType, d, -1))}
                  className="rounded-[14px] border border-[#E8E5DC] p-2 text-[#66655D] hover:bg-[#F8F7F2]"
                  aria-label={`Previous ${periodLabel.toLowerCase()} period`}
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDate((d) => shiftDate(periodType, d, 1))}
                  className="rounded-[14px] border border-[#E8E5DC] p-2 text-[#66655D] hover:bg-[#F8F7F2]"
                  aria-label={`Next ${periodLabel.toLowerCase()} period`}
                >
                  <ChevronRight size={16} />
                </button>
                <button
                  type="button"
                  onClick={goToToday}
                  className="ml-1 rounded-[14px] border border-[#E8E5DC] px-3 py-2 text-sm font-medium text-[#66655D] hover:bg-[#F8F7F2]"
                >
                  Today
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {periodType === "custom" ? (
                <>
                  <input
                    type="date"
                    aria-label="Start date"
                    value={customStart}
                    max={customEnd || undefined}
                    onChange={(event) => setCustomStart(event.target.value)}
                    className={`${inputClass} !w-auto`}
                  />
                  <span className="text-sm text-[#A5A398]">to</span>
                  <input
                    type="date"
                    aria-label="End date"
                    min={customStart}
                    value={customEnd}
                    onChange={(event) => setCustomEnd(event.target.value)}
                    className={`${inputClass} !w-auto`}
                  />
                </>
              ) : (
                <input
                  type={periodType === "monthly" ? "month" : "date"}
                  aria-label={periodType === "monthly" ? "Select month" : "Select date"}
                  value={periodType === "monthly" ? selectedDate.slice(0, 7) : selectedDate}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (!value) return;
                    setSelectedDate(periodType === "monthly" ? `${value}-01` : value);
                  }}
                  className={`${inputClass} !w-auto`}
                />
              )}
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#45443D]">
            <input
              type="checkbox"
              checked={compareEnabled}
              onChange={(event) => setCompareEnabled(event.target.checked)}
              className="h-4 w-4 accent-[#45443D]"
            />
            Compare with previous period
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#85847C]">
          <CalendarRange size={15} className="text-[#A5A398]" />
          <span className="font-medium text-[#30302A]">
            {range.start === range.end
              ? formatDate(range.start, true)
              : `${formatDate(range.start)} – ${formatDate(range.end)}`}
          </span>
          {compareEnabled && (
            <span className="text-[#A5A398]">
              vs {formatDate(previousRange.start)} – {formatDate(previousRange.end)}
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-[#EEECE5] pt-4 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#A5A398]"
            />
            <input
              type="text"
              aria-label="Search employee"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, employee code or email"
              className={`${inputClass} pl-9 pr-9`}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#A5A398] hover:text-[#45443D]"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {role !== "manager" && (
            <select
              aria-label="Department"
              value={departmentId}
              onChange={(event) => setDepartmentId(event.target.value)}
              className={`${inputClass} sm:max-w-xs`}
            >
              <option value="">All departments</option>
              {departments.map((department) => (
                <option key={department._id} value={department._id}>
                  {department.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-[22px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" onClick={loadReport} className="font-semibold underline">
            Try again
          </button>
        </div>
      )}

      {/* Overview: attendance rate + distribution */}
      <div className="rounded-[22px] border border-[#E8E5DC] bg-[#FFFEFA] p-5">
        <div className="flex flex-col gap-5 md:flex-row md:items-center">
          <div className="shrink-0 md:w-44">
            <p className="text-sm font-medium text-[#85847C]">{periodLabel} attendance rate</p>
            <p className="mt-1 text-4xl font-semibold tabular-nums tracking-tight text-[#252521]">
              {attendanceRate === null ? "—" : `${attendanceRate}%`}
            </p>
            <p className="mt-1 text-xs text-[#A5A398]">
              {expectedDays
                ? `${attendedDays} of ${expectedDays} expected days attended`
                : "No completed working days in this range"}
            </p>
          </div>

          <div className="flex-1">
            <div
              className="flex h-3 w-full overflow-hidden rounded-full bg-[#EFEEE8]"
              role="img"
              aria-label="Distribution of attendance statuses"
            >
              {WORKING_STATUSES.map((status) => {
                const value = dayTotals[status] || 0;
                if (!value || !trackedDays) return null;
                return (
                  <div
                    key={status}
                    title={`${STATUS_LABELS[status]}: ${value}`}
                    className={STATUS_DOT[status]}
                    style={{ width: `${(value / trackedDays) * 100}%` }}
                  />
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
              {WORKING_STATUSES.map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setActiveFilter(status)}
                  className="inline-flex items-center gap-2 text-xs text-[#66655D] hover:text-[#252521]"
                >
                  <span className={`h-2.5 w-2.5 rounded-sm ${STATUS_DOT[status]}`} />
                  {STATUS_LABELS[status]}
                  <span className="font-semibold tabular-nums text-[#30302A]">
                    {dayTotals[status] || 0}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {summary.map((item) => (
          <SummaryCard
            key={item.title}
            {...item}
            comparison={compareEnabled ? item.comparison : null}
          />
        ))}
      </div>

      {/* Employee table */}
      <div className="overflow-hidden rounded-[26px] border border-white bg-white shadow-[0_2px_12px_rgba(37,37,33,0.025)]">
        <div className="border-b border-[#EEECE5] px-5 py-5 sm:px-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-semibold text-[#252521]">Employee attendance</h2>
              <p className="mt-0.5 text-xs text-[#85847C]">
                {visibleEmployees.length} of {employees.length} employees
                {activeFilter !== "all" && ` · showing “${STATUS_LABELS[activeFilter]}”`}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-[14px] px-3 py-1.5 text-sm font-medium text-[#66655D] hover:bg-[#EFEEE8]"
                >
                  Clear filters
                </button>
              )}
              <button
                type="button"
                onClick={toggleAll}
                disabled={!visibleEmployees.length}
                className="inline-flex items-center gap-1.5 rounded-[14px] border border-[#E8E5DC] px-3 py-1.5 text-sm font-medium text-[#66655D] hover:bg-[#F8F7F2] disabled:opacity-50"
              >
                {allExpanded ? <ChevronsDownUp size={15} /> : <ChevronsUpDown size={15} />}
                {allExpanded ? "Collapse all" : "Expand all"}
              </button>
            </div>
          </div>

          <div className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1">
            {FILTERS.map((filter) => {
              const count = filterCounts[filter.value] || 0;
              const selected = activeFilter === filter.value;

              return (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => setActiveFilter(filter.value)}
                  aria-pressed={selected}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-[14px] px-3 py-1.5 text-sm font-medium transition ${
                    selected
                      ? "bg-[#30302A] text-white"
                      : "bg-[#EFEEE8] text-[#66655D] hover:bg-[#E5E3DA]"
                  }`}
                >
                  {filter.label}
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                      selected ? "bg-[#FFFEFA]/15 text-white" : "bg-[#FFFEFA] text-[#85847C]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {loading && !report ? (
          <div className="space-y-3 p-4" aria-busy="true">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-12 animate-pulse rounded-[14px] bg-[#EFEEE8]" />
            ))}
          </div>
        ) : visibleEmployees.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#45443D]">No employees match these filters</p>
            <p className="mt-2 text-sm text-[#85847C]">
              Try a different period, status or search term.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-[14px] bg-[#30302A] px-4 py-2 text-sm font-medium text-white hover:bg-[#45443D]"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className={`max-h-[75vh] overflow-auto transition-opacity ${loading ? "opacity-60" : ""}`}>
            <table className="w-full min-w-[1150px] text-left text-sm">
              <thead className="sticky top-0 z-10 bg-[#F7F6F2] text-[10px] uppercase tracking-[0.06em] text-[#85847C] shadow-[0_1px_0_0_#EEECE5]">
                <tr>
                  <th className="w-10 px-4 py-3" />
                  <SortHeader label="Employee" field="name" sort={sort} onSort={handleSort} />
                  <SortHeader label="Department" field="department" sort={sort} onSort={handleSort} />
                  <th className="px-4 py-3 font-medium">Days</th>
                  <SortHeader label="Present" field="present" sort={sort} onSort={handleSort} />
                  <SortHeader label="Late" field="late" sort={sort} onSort={handleSort} />
                  <SortHeader label="Half day" field="halfDay" sort={sort} onSort={handleSort} />
                  <SortHeader label="Absent" field="absent" sort={sort} onSort={handleSort} />
                  <SortHeader label="On leave" field="onLeave" sort={sort} onSort={handleSort} />
                  <SortHeader label="Deducted" field="deducted" sort={sort} onSort={handleSort} />
                  <SortHeader label="Leave balance" field="balance" sort={sort} onSort={handleSort} />
                </tr>
              </thead>

              <tbody className="divide-y divide-[#EEECE5]">
                {visibleEmployees.map((employee) => {
                  const c = employee.counts || {};
                  const prev = previousByEmployee.get(employee.employeeId) || {};
                  const balance = employee.annualLeaveBalance;
                  const expanded = Boolean(expandedEmployees[employee.employeeId]);

                  const days = (employee.days || []).filter(
                    (day) =>
                      activeFilter === "all" ||
                      activeFilter === "negative_balance" ||
                      getStatus(employee, day) === activeFilter
                  );

                  return (
                    <Fragment key={employee.employeeId}>
                      <tr
                        onClick={() => toggleEmployee(employee.employeeId)}
                        className={`cursor-pointer transition hover:bg-[#F8F7F2] ${
                          expanded ? "bg-[#F8F7F2]" : ""
                        }`}
                      >
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              toggleEmployee(employee.employeeId);
                            }}
                            aria-expanded={expanded}
                            aria-label={`${expanded ? "Collapse" : "Expand"} ${employee.employeeName}`}
                            className="rounded-[10px] p-1 text-[#85847C] hover:bg-[#E5E3DA]"
                          >
                            {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                          </button>
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E5E3DA] text-xs font-semibold text-[#66655D]">
                              {initials(employee.employeeName)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-[#252521]">
                                {employee.employeeName}
                              </p>
                              <p className="truncate text-xs text-[#85847C]">
                                {employee.employeeCode || employee.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3 text-[#66655D]">
                          {employee.departmentName || "—"}
                        </td>

                        <td className="px-4 py-3">
                          <DayStrip employee={employee} />
                        </td>

                        <td className="px-4 py-3 font-medium tabular-nums text-emerald-700">
                          {c.present || 0}
                          {compareEnabled && <Delta value={difference(c.present, prev.present)} />}
                        </td>
                        <td className={`px-4 py-3 tabular-nums ${c.late ? "font-medium text-amber-700" : "text-[#A5A398]"}`}>
                          {c.late || 0}
                          {compareEnabled && <Delta value={difference(c.late, prev.late)} inverse />}
                        </td>
                        <td className={`px-4 py-3 tabular-nums ${c.halfDay ? "font-medium text-orange-700" : "text-[#A5A398]"}`}>
                          {c.halfDay || 0}
                        </td>
                        <td className={`px-4 py-3 tabular-nums ${c.absent ? "font-medium text-rose-700" : "text-[#A5A398]"}`}>
                          {c.absent || 0}
                          {compareEnabled && <Delta value={difference(c.absent, prev.absent)} inverse />}
                        </td>
                        <td className={`px-4 py-3 tabular-nums ${c.onLeave ? "font-medium text-sky-700" : "text-[#A5A398]"}`}>
                          {c.onLeave || 0}
                        </td>
                        <td className={`px-4 py-3 tabular-nums ${Number(c.automaticHalfDayLeaveDeducted) > 0 ? "font-medium text-rose-600" : "text-[#A5A398]"}`}>
                          {Number(c.automaticHalfDayLeaveDeducted || 0).toFixed(1)} d
                        </td>

                        <td className="px-4 py-3">
                          {balance ? (
                            <div>
                              <p
                                className={`font-medium tabular-nums ${
                                  Number(balance.balance) < 0 ? "text-rose-600" : "text-[#30302A]"
                                }`}
                              >
                                {Number(balance.balance).toFixed(1)} days left
                              </p>
                              <div className="mt-1 h-1 w-24 overflow-hidden rounded-full bg-[#EFEEE8]">
                                <div
                                  className={`h-full ${
                                    Number(balance.balance) < 0 ? "bg-rose-500" : "bg-slate-400"
                                  }`}
                                  style={{
                                    width: `${
                                      Number(balance.total) > 0
                                        ? Math.min(100, (Number(balance.used) / Number(balance.total)) * 100)
                                        : 0
                                    }%`,
                                  }}
                                />
                              </div>
                              <p className="mt-0.5 text-xs tabular-nums text-[#A5A398]">
                                {Number(balance.used).toFixed(1)} of {Number(balance.total).toFixed(1)} used
                              </p>
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>

                      {expanded && (
                        <tr>
                          <td colSpan={11} className="bg-[#F8F7F2] px-5 pb-5 pt-1">
                            <div className="overflow-x-auto rounded-[13px] border border-[#E8E5DC] bg-[#FAF9F6]">
                              <table className="w-full min-w-[1050px] text-left text-sm">
                                <thead className="bg-[#EFEEE8] text-xs text-[#85847C]">
                                  <tr>
                                    <th className="px-4 py-2.5 font-medium">Date</th>
                                    <th className="px-4 py-2.5 font-medium">Status</th>
                                    <th className="px-4 py-2.5 font-medium">Half-day reason</th>
                                    <th className="px-4 py-2.5 font-medium">Check in</th>
                                    <th className="px-4 py-2.5 font-medium">Check out</th>
                                    <th className="px-4 py-2.5 font-medium">Worked</th>
                                    <th className="px-4 py-2.5 font-medium">Required</th>
                                    <th className="px-4 py-2.5 font-medium">Mode</th>
                                    <th className="px-4 py-2.5 font-medium">Leave deducted</th>
                                    <th className="px-4 py-2.5 font-medium">Notes</th>
                                  </tr>
                                </thead>

                                <tbody className="divide-y divide-[#EEECE5]">
                                  {days.length === 0 ? (
                                    <tr>
                                      <td colSpan={10} className="px-4 py-6 text-center text-[#85847C]">
                                        No days match the selected filter.
                                      </td>
                                    </tr>
                                  ) : (
                                    days.map((day) => {
                                      const attendance = day.attendance;
                                      const status = getStatus(employee, day);
                                      const short =
                                        attendance &&
                                        attendance.requiredWorkingMinutes != null &&
                                        Number(attendance.workedMinutes) <
                                          Number(attendance.requiredWorkingMinutes);

                                      return (
                                        <tr key={day.date}>
                                          <td className="whitespace-nowrap px-4 py-2.5 font-medium text-[#45443D]">
                                            {formatDate(day.date, true)}
                                          </td>
                                          <td className="px-4 py-2.5">
                                            <StatusBadge
                                              status={status}
                                              label={
                                                status === "incomplete" && day.date === initialDate
                                                  ? "Working now"
                                                  : undefined
                                              }
                                            />
                                          </td>
                                          <td className="px-4 py-2.5 text-[#66655D]">
                                            {getHalfDayReason(attendance)}
                                          </td>
                                          <td className="px-4 py-2.5 tabular-nums">
                                            {formatTime(attendance?.checkIn)}
                                          </td>
                                          <td className="px-4 py-2.5 tabular-nums">
                                            {formatTime(attendance?.checkOut)}
                                          </td>
                                          <td className={`px-4 py-2.5 tabular-nums ${short ? "font-medium text-orange-700" : ""}`}>
                                            {attendance ? formatMinutes(attendance.workedMinutes) : "—"}
                                          </td>
                                          <td className="px-4 py-2.5 tabular-nums text-[#85847C]">
                                            {attendance?.requiredWorkingMinutes == null
                                              ? "—"
                                              : formatMinutes(attendance.requiredWorkingMinutes)}
                                          </td>
                                          <td className="px-4 py-2.5 capitalize">
                                            {attendance?.isSaturdayWfh
                                              ? "Saturday WFH"
                                              : attendance?.mode || "—"}
                                          </td>
                                          <td className="px-4 py-2.5 tabular-nums">
                                            {Number(attendance?.halfDayLeaveDeducted || 0) > 0 ? (
                                              <span className="font-medium text-rose-600">
                                                −{attendance.halfDayLeaveDeducted} day
                                              </span>
                                            ) : (
                                              <span className="text-[#A5A398]">0</span>
                                            )}
                                          </td>
                                          <td className="px-4 py-2.5 text-[#66655D]">
                                            {getDayNote(day)}
                                          </td>
                                        </tr>
                                      );
                                    })
                                  )}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}