
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  RefreshCw,
  CalendarDays,
  ShieldCheck,
  Search,
  ChevronDown,
  ChevronUp,
  UserRound,
} from "lucide-react";

function formatDateTime(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function Value({ label, value }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 font-semibold text-slate-900">
        {value || "—"}
      </p>
    </div>
  );
}

function AuditDetails({ log }) {
  const before = log.before || {};
  const after = log.after || {};
  const requested = log.requested || {};

  return (
    <div className="space-y-4 border-t border-slate-100 bg-slate-50/70 p-4">
      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-900">
          Attendance values
        </h3>

        <div className="grid gap-3 sm:grid-cols-3">
          <Value
            label="Original Check-in"
            value={before.checkIn}
          />
          <Value
            label="Original Check-out"
            value={before.checkOut}
          />
          <Value
            label="Original Worked Minutes"
            value={before.workedMinutes}
          />
        </div>
      </div>

      {log.action === "attendance_corrected" && (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-slate-900">
            Corrected values
          </h3>

          <div className="grid gap-3 sm:grid-cols-3">
            <Value
              label="New Check-in"
              value={after.checkIn}
            />
            <Value
              label="New Check-out"
              value={after.checkOut}
            />
            <Value
              label="New Worked Minutes"
              value={after.workedMinutes}
            />
          </div>
        </div>
      )}

      {log.action === "attendance_correction_rejected" && (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-slate-900">
            Requested values
          </h3>

          <div className="grid gap-3 sm:grid-cols-2">
            <Value label="Requested Check-in" value={requested.checkIn} />
            <Value label="Requested Check-out" value={requested.checkOut} />
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Value label="Employee reason" value={log.reason} />
        <Value label="Reviewer remarks" value={log.reviewRemarks} />
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-slate-500">
        <span>
          Reviewer: {log.performedBy?.name || "Unavailable"}
        </span>
        <span>
          Role: {log.performedBy?.role || "—"}
        </span>
        <span>
          Action time: {formatDateTime(log.createdAt)}
        </span>
      </div>
    </div>
  );
}

export default function AttendanceAuditClient({ role }) {
  const [logs, setLogs] = useState([]);
  const [date, setDate] = useState("");
  const [action, setAction] = useState("all");
  const [employeeId, setEmployeeId] = useState("");
  const [expandedId, setExpandedId] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLogs = useCallback(async (requestedPage = 1) => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(requestedPage),
        limit: "20",
        action,
      });

      if (date) params.set("date", date);
      if (employeeId.trim()) {
        params.set("employeeId", employeeId.trim());
      }

      const response = await fetch(
        `/api/attendance/audit-logs?${params.toString()}`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Could not load audit logs.");
      }

      setLogs(result.logs || []);
      setPagination(result.pagination);
      setPage(requestedPage);
    } catch (error) {
      setError(error.message || "Something went wrong.");
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [date, action, employeeId]);

  useEffect(() => {
    loadLogs(1);
  }, [loadLogs]);

  return (
    <div className="space-y-6 p-6 md:p-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Attendance Audit Logs
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track attendance corrections and review decisions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadLogs(page)}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <ShieldCheck className="text-slate-500" size={20} />
          <p className="mt-3 text-lg font-bold text-slate-900">
            Audit Trail
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Approved and rejected correction actions
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <UserRound className="text-slate-500" size={20} />
          <p className="mt-3 text-lg font-bold text-slate-900">
            {role === "employee"
              ? "My Records"
              : role === "manager"
                ? "Team Records"
                : "Organization Records"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Visibility based on your role
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <Search className="text-slate-500" size={20} />
          <p className="mt-3 text-lg font-bold text-slate-900">
            {pagination.total || 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Matching audit entries
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-600">
            Filter by date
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

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-600">
            Audit action
          </label>
          <select
            value={action}
            onChange={(event) => setAction(event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-400"
          >
            <option value="all">All Actions</option>
            <option value="attendance_corrected">
              Approved Corrections
            </option>
            <option value="attendance_correction_rejected">
              Rejected Corrections
            </option>
          </select>
        </div>

        {role === "admin" || role === "hr" ? (
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Employee ID (optional)
            </label>
            <input
              value={employeeId}
              onChange={(event) => setEmployeeId(event.target.value)}
              placeholder="Enter employee MongoDB ID"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
            />
          </div>
        ) : null}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-4 py-4">
          <h2 className="font-semibold text-slate-900">
            Audit History
          </h2>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Loading audit history...
          </div>
        ) : logs.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            No audit entries found.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.map((log) => {
              const expanded = expandedId === log._id;
              const approved = log.action === "attendance_corrected";

              return (
                <div key={log._id}>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId(expanded ? "" : log._id)
                    }
                    className="flex w-full flex-col justify-between gap-3 px-4 py-4 text-left hover:bg-slate-50 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`rounded-xl p-2 ${
                          approved
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        <ShieldCheck size={18} />
                      </div>

                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {log.employee?.name || "Unknown employee"}
                          {log.employee?.employeeCode
                            ? ` · ${log.employee.employeeCode}`
                            : ""}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {log.dateKey} ·{" "}
                          {approved
                            ? "Correction approved"
                            : "Correction rejected"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="text-left sm:text-right">
                        <p
                          className={`text-xs font-semibold ${
                            approved
                              ? "text-emerald-700"
                              : "text-rose-700"
                          }`}
                        >
                          {approved ? "Approved" : "Rejected"}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {formatDateTime(log.createdAt)}
                        </p>
                      </div>

                      {expanded ? (
                        <ChevronUp size={18} />
                      ) : (
                        <ChevronDown size={18} />
                      )}
                    </div>
                  </button>

                  {expanded && <AuditDetails log={log} />}
                </div>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
          <button
            type="button"
            disabled={loading || page <= 1}
            onClick={() => loadLogs(page - 1)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40"
          >
            Previous
          </button>

          <span className="text-xs text-slate-500">
            Page {pagination.page || 1} of {pagination.totalPages || 0}
          </span>

          <button
            type="button"
            disabled={
              loading ||
              !pagination.totalPages ||
              page >= pagination.totalPages
            }
            onClick={() => loadLogs(page + 1)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
