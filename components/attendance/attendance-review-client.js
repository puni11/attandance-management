
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  RefreshCw,
  Search,
  Download,
  Users,
  Clock3,
  AlertTriangle,
  LogOut,
  CalendarDays,
} from "lucide-react";

const FILTERS = [
  { value: "all", label: "All Attendance" },
  { value: "late", label: "Late Arrivals" },
  { value: "half_day", label: "Half Days" },
  { value: "incomplete", label: "Incomplete Checkout" },
];

function formatTime(value) {
  if (!value) return "—";

  if (typeof value === "string") {
    const [hours, minutes] = value.split(":");
    const hour = Number(hours);
    return `${hour % 12 || 12}:${minutes} ${hour >= 12 ? "PM" : "AM"}`;
  }

  return "—";
}

function formatDuration(value) {
  const minutes = Number(value || 0);
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function downloadCsv(records, date) {
  const headers = [
    "Employee Code",
    "Employee Name",
    "Email",
    "Status",
    "Date",
    "Check In",
    "Check Out",
    "Worked",
    "Required Minutes",
    "Mode",
  ];

  const rows = records.map((record) => [
    record.employee.employeeCode,
    record.employee.name,
    record.employee.email,
    record.status,
    record.dateKey,
    record.checkIn?.time || "",
    record.checkOut?.time || "",
    formatDuration(record.workedMinutes),
    record.requiredWorkingMinutes ?? "",
    record.isSaturdayWfh ? "Saturday WFH" : record.mode,
  ]);

  const escape = (value) =>
    `"${String(value ?? "").replaceAll('"', '""')}"`;

  const csv = [
    headers.map(escape).join(","),
    ...rows.map((row) => row.map(escape).join(",")),
  ].join("\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `attendance-review-${date}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function StatCard({ title, value, icon: Icon, subtitle }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <span className="rounded-xl bg-slate-100 p-2 text-slate-600">
          <Icon size={18} />
        </span>
      </div>
      <p className="mt-3 text-2xl font-bold text-slate-900">{value ?? 0}</p>
      <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}

function StatusBadge({ status }) {
  const styles = {
    present: "bg-emerald-50 text-emerald-700",
    late: "bg-amber-50 text-amber-700",
    half_day: "bg-orange-50 text-orange-700",
  };

  const labels = {
    present: "Present",
    late: "Late",
    half_day: "Half Day",
  };

  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
        styles[status] || "bg-slate-100 text-slate-600"
      }`}
    >
      {labels[status] || status}
    </span>
  );
}

export default function AttendanceReviewClient({
  initialDate,
  role,
}) {
  const [date, setDate] = useState(initialDate);
  const [type, setType] = useState("all");
  const [departmentId, setDepartmentId] = useState("");
  const [search, setSearch] = useState("");
  const [departments, setDepartments] = useState([]);
  const [records, setRecords] = useState([]);
  const [counts, setCounts] = useState({});
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDepartments = useCallback(async () => {
    if (role === "manager") return;

    try {
      const response = await fetch("/api/departments", {
        cache: "no-store",
      });
      const result = await response.json();

      if (response.ok && result.success) {
        setDepartments(result.departments || []);
      }
    } catch (error) {
      console.error("Department loading failed:", error);
    }
  }, [role]);

  const loadRecords = useCallback(
    async (requestedPage = 1) => {
      setLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({
          date,
          type,
          page: String(requestedPage),
          limit: "20",
        });

        if (departmentId) params.set("departmentId", departmentId);
        if (search.trim()) params.set("search", search.trim());

        const response = await fetch(
          `/api/attendance/review?${params.toString()}`,
          { cache: "no-store" }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load attendance.");
        }

        setRecords(result.records || []);
        setCounts(result.counts || {});
        setPagination(result.pagination || {});
      } catch (error) {
        setError(error.message || "Something went wrong.");
        setRecords([]);
      } finally {
        setLoading(false);
      }
    },
    [date, type, departmentId, search]
  );

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  useEffect(() => {
    loadRecords(1);
  }, [loadRecords]);

  return (
    <div className="space-y-6 p-6 md:p-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Attendance Review
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review employee check-ins, late arrivals and incomplete attendance.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => loadRecords(pagination.page || 1)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => downloadCsv(records, date)}
            disabled={!records.length || loading}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Attendance Records"
          value={counts.total}
          subtitle="Records for selected date"
          icon={Users}
        />
        <StatCard
          title="Late Arrivals"
          value={counts.late}
          subtitle="Employees marked late"
          icon={Clock3}
        />
        <StatCard
          title="Half Days"
          value={counts.halfDay}
          subtitle="Automatically marked half-days"
          icon={AlertTriangle}
        />
        <StatCard
          title="Incomplete Checkout"
          value={counts.incomplete}
          subtitle="Not checked out yet"
          icon={LogOut}
        />
      </div>

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setType(filter.value)}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                type === filter.value
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Attendance Date
            </label>
            <div className="relative">
              <CalendarDays
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-slate-400"
              />
            </div>
          </div>

          {role !== "manager" && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                Department
              </label>
              <select
                value={departmentId}
                onChange={(event) => setDepartmentId(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-400"
              >
                <option value="">All Departments</option>
                {departments.map((department) => (
                  <option key={department._id} value={department._id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Search Employee
            </label>
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name, code or email..."
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-slate-400"
              />
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-4">
          <div>
            <h2 className="font-semibold text-slate-900">
              Attendance Records
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {pagination.total || 0} matching records · {date}
            </p>
          </div>
          <span className="text-xs text-slate-500">
            Page {pagination.page || 1} of {pagination.totalPages || 1}
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Loading records...
          </div>
        ) : records.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            No attendance records found for these filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Check In</th>
                  <th className="px-4 py-3">Check Out</th>
                  <th className="px-4 py-3">Worked</th>
                  <th className="px-4 py-3">Required</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Checkout Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((record) => (
                  <tr key={record._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {record.employee.name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {record.employee.employeeCode ||
                          record.employee.email}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={record.status} />
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {formatTime(record.checkIn?.time)}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {formatTime(record.checkOut?.time)}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {formatDuration(record.workedMinutes)}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {record.requiredWorkingMinutes == null
                        ? "—"
                        : formatDuration(record.requiredWorkingMinutes)}
                    </td>
                    <td className="px-4 py-3 capitalize">
                      {record.isSaturdayWfh
                        ? "Saturday WFH"
                        : record.mode || "—"}
                    </td>
                    <td className="px-4 py-3">
                      {record.checkOut?.timestamp ? (
                        <span className="font-medium text-emerald-700">
                          Completed
                        </span>
                      ) : (
                        <span className="font-medium text-amber-700">
                          Pending
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
          <button
            type="button"
            disabled={loading || pagination.page <= 1}
            onClick={() => loadRecords(pagination.page - 1)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40"
          >
            Previous
          </button>

          <span className="text-xs text-slate-500">
            {pagination.total || 0} records
          </span>

          <button
            type="button"
            disabled={
              loading ||
              !pagination.totalPages ||
              pagination.page >= pagination.totalPages
            }
            onClick={() => loadRecords(pagination.page + 1)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
