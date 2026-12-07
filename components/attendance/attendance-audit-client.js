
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
    <div className="rounded-[14px] border border-[#EAE8E1] bg-[#F8F7F2] p-3.5">
      <p className="text-xs text-[#85847C]">{label}</p>
      <p className="mt-1.5 text-sm font-semibold text-[#252521]">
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
    <div className="space-y-5 border-t border-[#EEECE5] bg-[#F8F7F2] p-4 sm:p-5">
      <div>
        <h3 className="mb-3 text-sm font-semibold text-[#252521]">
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
          <h3 className="mb-3 text-sm font-semibold text-[#252521]">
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
          <h3 className="mb-3 text-sm font-semibold text-[#252521]">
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

      <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-[#E8E5DC] pt-3 text-xs text-[#85847C]">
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
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-medium tracking-tight text-[#252521] sm:text-[40px]">
            Attendance Audit Logs
          </h1>
          <p className="mt-1.5 text-sm text-[#85847C]">
            Track attendance corrections and review decisions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadLogs(page)}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-full bg-[#252521] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#45443D] disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-[22px] border border-[#E4EBD4] bg-[#EEF3DF] p-4 sm:p-5">
          <ShieldCheck className="text-slate-500" size={20} />
          <p className="mt-3 text-lg font-semibold text-[#252521]">
            Audit Trail
          </p>
          <p className="mt-1 text-xs text-[#85847C]">
            Approved and rejected correction actions
          </p>
        </div>

        <div className="rounded-[22px] border border-[#DDEDE5] bg-[#E6F3EC] p-4 sm:p-5">
          <UserRound className="text-slate-500" size={20} />
          <p className="mt-3 text-lg font-semibold text-[#252521]">
            {role === "employee"
              ? "My Records"
              : role === "manager"
                ? "Team Records"
                : "Organization Records"}
          </p>
          <p className="mt-1 text-xs text-[#85847C]">
            Visibility based on your role
          </p>
        </div>

        <div className="rounded-[22px] border border-[#E8E0F1] bg-[#F0EAF7] p-4 sm:p-5">
          <Search className="text-slate-500" size={20} />
          <p className="mt-3 text-lg font-semibold text-[#252521]">
            {pagination.total || 0}
          </p>
          <p className="mt-1 text-xs text-[#85847C]">
            Matching audit entries
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-[24px] border border-[#EEECE5] bg-white p-5 sm:grid-cols-2 sm:p-6">
        <div>
          <label className="mb-2 block text-xs font-medium text-[#77766E]">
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
              className="w-full rounded-[14px] border border-[#E8E5DC] bg-[#F8F7F2] py-3 pl-10 pr-3 text-sm text-[#30302A] outline-none transition focus:border-[#B9B5A8] focus:ring-2 focus:ring-[#E8E5DC]"
            />
          </div>
        </div>

        <div>
          <label className="mb-2 block text-xs font-medium text-[#77766E]">
            Audit action
          </label>
          <select
            value={action}
            onChange={(event) => setAction(event.target.value)}
            className="w-full rounded-[14px] border border-[#E8E5DC] bg-[#F8F7F2] px-3 py-3 text-sm text-[#30302A] outline-none transition focus:border-[#B9B5A8] focus:ring-2 focus:ring-[#E8E5DC]"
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
            <label className="mb-2 block text-xs font-medium text-[#77766E]">
              Employee ID (optional)
            </label>
            <input
              value={employeeId}
              onChange={(event) => setEmployeeId(event.target.value)}
              placeholder="Enter employee MongoDB ID"
              className="w-full rounded-[14px] border border-[#E8E5DC] bg-[#F8F7F2] px-3 py-3 text-sm text-[#30302A] outline-none transition focus:border-[#B9B5A8] focus:ring-2 focus:ring-[#E8E5DC]"
            />
          </div>
        ) : null}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-[24px] border border-[#EEECE5] bg-white">
        <div className="border-b border-[#EEECE5] px-5 py-5 sm:px-6">
          <h2 className="font-semibold text-[#252521]">
            Audit History
          </h2>
        </div>

        {loading ? (
          <div className="p-14 text-center text-sm text-[#85847C]">
            Loading audit history...
          </div>
        ) : logs.length === 0 ? (
          <div className="p-14 text-center text-sm text-[#85847C]">
            No audit entries found.
          </div>
        ) : (
          <div className="divide-y divide-[#EEECE5]">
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
                    className="flex w-full flex-col justify-between gap-3 px-5 py-5 text-left transition hover:bg-[#FAF9F6] sm:flex-row sm:items-center sm:px-6"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`rounded-xl p-2 ${
                          approved
                            ? "bg-[#E4F2E9] text-[#397653]"
                            : "bg-[#FBE9E7] text-[#B85C53]"
                        }`}
                      >
                        <ShieldCheck size={18} />
                      </div>

                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#252521]">
                          {log.employee?.name || "Unknown employee"}
                          {log.employee?.employeeCode
                            ? ` · ${log.employee.employeeCode}`
                            : ""}
                        </p>
                        <p className="mt-1 text-xs text-[#85847C]">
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
                              ? "text-[#397653]"
                              : "text-[#B85C53]"
                          }`}
                        >
                          {approved ? "Approved" : "Rejected"}
                        </p>
                        <p className="mt-1 text-xs text-[#85847C]">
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

        <div className="flex items-center justify-between border-t border-[#EEECE5] px-5 py-4 sm:px-6">
          <button
            type="button"
            disabled={loading || page <= 1}
            onClick={() => loadLogs(page - 1)}
            className="rounded-full border border-[#E8E5DC] bg-[#F8F7F2] px-4 py-2 text-sm font-medium text-[#66655D] transition hover:bg-[#EFEEE8] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Previous
          </button>

          <span className="text-xs text-[#85847C]">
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
            className="rounded-full border border-[#E8E5DC] bg-[#F8F7F2] px-4 py-2 text-sm font-medium text-[#66655D] transition hover:bg-[#EFEEE8] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
