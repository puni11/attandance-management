"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  CalendarDays,
  Clock3,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Eye,
  X,
  Loader2,
  Users,
  FileText,
  MessageSquare,
  Filter,
  ArrowUpRight,
} from "lucide-react";

/* ---------- style tokens (shared with the dashboard) ---------- */

const card =
  "rounded-[28px] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_10px_30px_rgba(16,24,40,0.06)]";

const inputClass =
  "h-11 w-full rounded-xl border border-transparent bg-slate-100 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-lime-400 focus:bg-white focus:ring-4 focus:ring-lime-200/60";

const pillDark =
  "inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lime-300/60 disabled:opacity-50";

const pillLight =
  "inline-flex items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-medium text-slate-800 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lime-300/60 disabled:opacity-50";

const statusStyles = {
  pending: "bg-amber-100 text-amber-800",
  processing: "bg-sky-100 text-sky-800",
  approved: "bg-lime-200 text-lime-900",
  rejected: "bg-red-100 text-red-700",
  cancelled: "bg-slate-100 text-slate-600",
};

function formatDate(date) {
  if (!date) return "—";

  const parsed = new Date(`${date}T00:00:00`);

  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getErrorMessage(data) {
  return data?.message || data?.error || "Something went wrong.";
}

function getEmployee(leave) {
  return leave.employee || {};
}

function getEmployeeName(leave) {
  const employee = getEmployee(leave);

  return employee.name || leave.employeeName || "Unknown Employee";
}

function getEmployeeCode(leave) {
  const employee = getEmployee(leave);

  return employee.employeeCode || leave.employeeCode || "—";
}

function getDepartment(leave) {
  const employee = getEmployee(leave);

  return employee.departmentName || leave.departmentName || "—";
}

function initialsOf(name) {
  return (name || "?")
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function LeaveApprovalsClient({ role = "manager" }) {
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [selectedLeave, setSelectedLeave] = useState(null);
  const [remarks, setRemarks] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const isManager = role === "manager";
  const isAdmin = role === "admin";
  const canTakeAction = isManager;

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/leaves/approvals", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(getErrorMessage(data));
      }

      setLeaves(data.approvals || data.leaves || []);
    } catch (err) {
      setError(err.message || "Unable to load leave approvals.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  const filteredLeaves = useMemo(() => {
    return leaves.filter((leave) => {
      const employeeName = getEmployeeName(leave).toLowerCase();
      const employeeCode = getEmployeeCode(leave).toLowerCase();
      const department = getDepartment(leave).toLowerCase();
      const query = search.toLowerCase().trim();

      const matchesSearch =
        !query ||
        employeeName.includes(query) ||
        employeeCode.includes(query) ||
        department.includes(query);

      const matchesStatus =
        statusFilter === "all" || leave.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [leaves, search, statusFilter]);

  const pendingCount = leaves.filter((leave) => leave.status === "pending").length;
  const approvedCount = leaves.filter((leave) => leave.status === "approved").length;
  const rejectedCount = leaves.filter((leave) => leave.status === "rejected").length;

  async function handleDecision(action) {
    if (!selectedLeave) return;

    if (!["approve", "reject"].includes(action)) return;

    if (action === "reject" && !remarks.trim()) {
      setError("Please enter a reason before rejecting the request.");
      return;
    }

    setActionLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/leaves/approvals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leaveId: selectedLeave._id,
          action,
          remarks: remarks.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(getErrorMessage(data));
      }

      setSuccess(
        action === "approve"
          ? "Leave application approved successfully."
          : "Leave application rejected."
      );

      setSelectedLeave(null);
      setRemarks("");

      await loadLeaves();
    } catch (err) {
      setError(err.message || "Unable to process leave request.");
    } finally {
      setActionLoading(false);
    }
  }

  function openDetails(leave) {
    setSelectedLeave(leave);
    setRemarks(leave.managerRemarks || "");
    setError("");
  }

  function closeDetails() {
    if (actionLoading) return;
    setSelectedLeave(null);
    setError("");
  }

  const pendingShare =
    leaves.length > 0 ? Math.round((pendingCount / leaves.length) * 100) : 0;

  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-[#EEF0F3] p-4 sm:p-6 lg:p-8">
      {/* pastel glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -right-24 -top-32 h-[400px] w-[560px] rounded-full bg-gradient-to-br from-pink-200 via-amber-100 to-sky-200 opacity-70 blur-3xl" />
        <div className="absolute -left-24 bottom-0 h-[300px] w-[420px] rounded-full bg-lime-100 opacity-70 blur-3xl" />
      </div>

      <div className="mx-auto max-w-[1500px] space-y-5">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h1 className="text-2xl font-medium tracking-tight text-slate-900 sm:text-3xl">
              Leave Approvals
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Review employee leave applications and track their decisions.
            </p>
          </div>

          <button onClick={loadLeaves} disabled={loading} className={pillLight}>
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {/* Alerts */}
        {error && !selectedLeave && (
          <div
            role="alert"
            className="flex items-center gap-3 rounded-2xl bg-red-50 p-4 text-sm text-red-700"
          >
            <AlertCircle size={18} />
            {error}
            <button
              onClick={() => setError("")}
              className="ml-auto"
              aria-label="Dismiss error"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-2xl bg-lime-100 p-4 text-sm text-lime-900"
          >
            <CheckCircle2 size={18} />
            {success}
            <button
              onClick={() => setSuccess("")}
              className="ml-auto"
              aria-label="Dismiss notification"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total requests"
            value={leaves.length}
            subtitle="Applications in this queue"
            icon={FileText}
          />
          <SummaryCard
            title="Pending requests"
            value={pendingCount}
            subtitle={`${pendingShare}% of the queue awaits a decision`}
            icon={Clock3}
            tone="mint"
          />
          <SummaryCard
            title="Approved"
            value={approvedCount}
            subtitle="Successfully approved"
            icon={CheckCircle2}
          />
          <SummaryCard
            title="Rejected"
            value={rejectedCount}
            subtitle="Declined applications"
            icon={XCircle}
          />
        </div>

        {/* Admin notice */}
        {isAdmin && (
          <div className="flex items-start gap-3 rounded-[24px] bg-slate-900 p-5 text-white">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lime-300 text-slate-900">
              <Eye size={17} />
            </div>
            <div>
              <p className="text-sm font-medium">Admin viewing mode</p>
              <p className="mt-1 text-xs leading-5 text-slate-300">
                You can review leave applications across employees. Approval
                and rejection actions are currently reserved for reporting managers.
              </p>
            </div>
          </div>
        )}

        {/* Requests list */}
        <section className={`${card} overflow-hidden`}>
          <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-sm font-medium text-slate-900">
                Employee Leave Requests
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Showing {filteredLeaves.length} of {leaves.length} applications
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="hidden items-center gap-2 rounded-full bg-lime-200 px-3.5 py-2 text-xs font-medium text-lime-900 xl:flex">
                <Users size={14} />
                {isAdmin ? "All employees" : "Your reporting team"}
              </div>

              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, code or department"
                  aria-label="Search leave requests"
                  className={`${inputClass} pl-10 pr-4 sm:w-72`}
                />
              </div>

              <div className="relative sm:min-w-[180px]">
                <Filter
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter by status"
                  className={`${inputClass} appearance-none pl-10 pr-9`}
                >
                  <option value="all">All statuses</option>
                  <option value="pending">Pending</option>
                  <option value="processing">Processing</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-3 p-16 text-sm text-slate-500">
              <Loader2 size={20} className="animate-spin" />
              Loading leave requests...
            </div>
          ) : filteredLeaves.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-lime-200 text-slate-800">
                <CalendarDays size={24} />
              </div>
              <h3 className="font-medium text-slate-900">
                No leave requests found
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Try changing your filters or check again later.
              </p>
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto px-5 lg:block">
                <table className="w-full text-left">
                  <thead className="text-xs text-slate-400">
                    <tr>
                      <th className="pb-3 pr-4 font-normal">Employee</th>
                      <th className="pb-3 pr-4 font-normal">Leave period</th>
                      <th className="pb-3 pr-4 font-normal">Duration</th>
                      <th className="pb-3 pr-4 font-normal">Days</th>
                      <th className="pb-3 pr-4 font-normal">Status</th>
                      <th className="pb-3 text-right font-normal">Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredLeaves.map((leave) => (
                      <tr
                        key={leave._id}
                        className="border-t border-slate-100 transition hover:bg-slate-50/70"
                      >
                        <td className="py-4 pr-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-medium text-white">
                              {initialsOf(getEmployeeName(leave))}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-slate-900">
                                {getEmployeeName(leave)}
                              </p>
                              <p className="truncate text-xs text-slate-400">
                                {getEmployeeCode(leave)}
                                {" · "}
                                {getDepartment(leave)}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-4 pr-4">
                          <p className="text-sm font-medium text-slate-900">
                            {formatDate(leave.startDate)}
                          </p>
                          {leave.startDate !== leave.endDate && (
                            <p className="mt-1 text-xs text-slate-400">
                              to {formatDate(leave.endDate)}
                            </p>
                          )}
                        </td>

                        <td className="py-4 pr-4 text-sm text-slate-600">
                          {leave.duration === "half_day"
                            ? `Half Day · ${leave.halfDayPeriod === "first_half" ? "First" : "Second"}`
                            : "Full Day"}
                        </td>

                        <td className="py-4 pr-4 text-sm font-medium tabular-nums text-slate-900">
                          {leave.days ?? "—"}
                        </td>

                        <td className="py-4 pr-4">
                          <StatusBadge status={leave.status} />
                        </td>

                        <td className="py-4 text-right">
                          <button
                            onClick={() => openDetails(leave)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-2 text-xs font-medium text-slate-800 transition hover:bg-lime-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lime-300/60"
                          >
                            View details
                            <ArrowUpRight size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="space-y-3 p-4 lg:hidden">
                {filteredLeaves.map((leave) => (
                  <div key={leave._id} className="rounded-2xl bg-slate-50 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-medium text-white">
                          {initialsOf(getEmployeeName(leave))}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-slate-900">
                            {getEmployeeName(leave)}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400">
                            {getEmployeeCode(leave)}
                          </p>
                        </div>
                      </div>

                      <StatusBadge status={leave.status} />
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-xs text-slate-400">Start date</p>
                        <p className="mt-1 font-medium text-slate-700">
                          {formatDate(leave.startDate)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400">Leave days</p>
                        <p className="mt-1 font-medium text-slate-700">
                          {leave.days ?? "—"}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => openDetails(leave)}
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-white py-2.5 text-xs font-medium text-slate-800 shadow-sm"
                    >
                      View details
                      <ArrowUpRight size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Details modal */}
      {selectedLeave && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDetails();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Leave application details"
            className="my-auto w-full max-w-2xl overflow-hidden rounded-[28px] bg-white shadow-[0_30px_80px_rgba(16,24,40,0.3)]"
          >
            <div className="flex items-start justify-between px-6 py-5">
              <div>
                <h2 className="text-lg font-medium text-slate-900">
                  Leave application details
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Review the employee's leave information.
                </p>
              </div>

              <button
                onClick={closeDetails}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200"
              >
                <X size={17} />
              </button>
            </div>

            <div className="space-y-5 px-6 pb-6 pt-1">
              {error && (
                <div
                  role="alert"
                  className="rounded-2xl bg-red-50 p-3 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#D3EBDD] p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-900 text-sm font-medium text-white">
                    {initialsOf(getEmployeeName(selectedLeave))}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {getEmployeeName(selectedLeave)}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {getEmployeeCode(selectedLeave)}
                      {" · "}
                      {getDepartment(selectedLeave)}
                    </p>
                  </div>
                </div>
                <StatusBadge status={selectedLeave.status} />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <DetailItem
                  label="Start date"
                  value={formatDate(selectedLeave.startDate)}
                  icon={CalendarDays}
                />
                <DetailItem
                  label="End date"
                  value={formatDate(selectedLeave.endDate)}
                  icon={CalendarDays}
                />
                <DetailItem
                  label="Duration"
                  value={
                    selectedLeave.duration === "half_day"
                      ? `Half Day (${selectedLeave.halfDayPeriod === "first_half" ? "First" : "Second"})`
                      : "Full Day"
                  }
                  icon={Clock3}
                />
                <DetailItem
                  label="Total leave days"
                  value={`${selectedLeave.days ?? "—"} days`}
                  icon={CalendarDays}
                />
              </div>

              <div>
                <p className="mb-2 flex items-center gap-2 text-sm text-slate-600">
                  <FileText size={15} />
                  Employee's reason
                </p>
                <div className="rounded-2xl bg-slate-100 p-4 text-sm leading-6 text-slate-700">
                  {selectedLeave.reason || "No reason provided."}
                </div>
              </div>

              {selectedLeave.status !== "pending" && (
                <div>
                  <p className="mb-2 flex items-center gap-2 text-sm text-slate-600">
                    <MessageSquare size={15} />
                    Manager remarks
                  </p>
                  <div className="rounded-2xl bg-slate-100 p-4 text-sm text-slate-700">
                    {selectedLeave.managerRemarks || "No remarks available."}
                  </div>
                </div>
              )}

              {canTakeAction && selectedLeave.status === "pending" && (
                <div>
                  <label
                    htmlFor="leave-remarks"
                    className="mb-2 flex items-center gap-2 text-sm text-slate-600"
                  >
                    <MessageSquare size={15} />
                    Remarks
                    <span className="text-xs text-slate-400">
                      (required when rejecting)
                    </span>
                  </label>
                  <textarea
                    id="leave-remarks"
                    rows={3}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Add approval or rejection remarks..."
                    className="w-full resize-none rounded-xl border border-transparent bg-slate-100 px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-lime-400 focus:bg-white focus:ring-4 focus:ring-lime-200/60"
                  />
                </div>
              )}

              {canTakeAction && selectedLeave.status === "pending" ? (
                <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
                  <button
                    onClick={closeDetails}
                    disabled={actionLoading}
                    className="rounded-full bg-slate-100 px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-200"
                  >
                    Close
                  </button>

                  <button
                    onClick={() => handleDecision("reject")}
                    disabled={actionLoading}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-red-50 px-5 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-100 disabled:opacity-50"
                  >
                    <XCircle size={16} />
                    Reject
                  </button>

                  <button
                    onClick={() => handleDecision("approve")}
                    disabled={actionLoading}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-lime-300 px-5 py-2.5 text-sm font-medium text-slate-900 transition hover:bg-lime-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lime-300/60 disabled:opacity-50"
                  >
                    {actionLoading ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <CheckCircle2 size={16} />
                    )}
                    Approve leave
                  </button>
                </div>
              ) : (
                <div className="flex justify-end border-t border-slate-100 pt-5">
                  <button onClick={closeDetails} className={pillDark}>
                    Close
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ title, value, subtitle, icon: Icon, tone = "white" }) {
  return (
    <div
      className={`rounded-[28px] p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_10px_30px_rgba(16,24,40,0.06)] ${
        tone === "mint" ? "bg-[#D3EBDD]" : "bg-white"
      }`}
    >
      <div className="flex items-start justify-between">
        <p className="text-sm text-slate-600">{title}</p>
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-lime-300 text-slate-900">
          <Icon size={17} />
        </div>
      </div>

      <p className="mt-4 text-4xl font-medium tabular-nums tracking-tight text-slate-900">
        {value}
      </p>
      <p className="mt-1.5 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}

function StatusBadge({ status }) {
  const labels = {
    pending: "Pending",
    processing: "Processing",
    approved: "Approved",
    rejected: "Rejected",
    cancelled: "Cancelled",
  };

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
        statusStyles[status] || statusStyles.pending
      }`}
    >
      {labels[status] || status}
    </span>
  );
}

function DetailItem({ label, value, icon: Icon }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4">
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <Icon size={14} />
        {label}
      </div>
      <p className="mt-2 text-sm font-medium text-slate-900">{value}</p>
    </div>
  );
}