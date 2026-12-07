
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Clock3,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Search,
  UserRound,
  CalendarDays,
  FileText,
  ShieldCheck,
  Eye,
  X,
  MessageSquare,
  AlertCircle,
  ArrowUpRight,
  Users,
  CalendarCheck,
} from "lucide-react";

const statusStyles = {
  pending: "bg-[#F8EBD6] text-[#A66F21]",
  approved: "bg-[#E2EEE3] text-[#52785A]",
  rejected: "bg-[#F4E3E0] text-[#B65D53]",
};

const filters = ["pending", "approved", "rejected", "all"];

function StatusBadge({ status }) {
  const normalized = String(status || "pending").toLowerCase();

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${
        statusStyles[normalized] || statusStyles.pending
      }`}
    >
      {normalized === "approved" ? (
        <CheckCircle2 size={13} />
      ) : normalized === "rejected" ? (
        <XCircle size={13} />
      ) : (
        <Clock3 size={13} />
      )}
      {normalized}
    </span>
  );
}

function StatCard({ title, value, icon: Icon, background, iconBackground }) {
  return (
    <div className={`rounded-[24px] p-5 sm:p-6 ${background}`}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-[#77766F]">{title}</p>
        <div
          className={`flex size-10 items-center justify-center rounded-2xl ${iconBackground}`}
        >
          <Icon size={19} />
        </div>
      </div>

      <p className="mt-4 text-3xl font-semibold tracking-tight text-[#252521]">
        {value}
      </p>
    </div>
  );
}

function EmployeeAvatar({ size = "normal" }) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-2xl bg-[#E9E8DF] text-[#77766F] ${
        size === "large" ? "size-12" : "size-10"
      }`}
    >
      <UserRound size={size === "large" ? 21 : 18} />
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-[#DAD8D0] bg-[#FAF9F6] px-5 py-14 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-[#EAE9E1] text-[#77766F]">
        <FileText size={25} />
      </div>
      <p className="mt-4 font-semibold text-[#292923]">
        No requests found
      </p>
      <p className="mt-1 text-sm text-[#85847C]">
        Try changing your filters or search.
      </p>
    </div>
  );
}

export default function LateApprovalsClient({ role }) {
  const [approvals, setApprovals] = useState([]);
  const [filter, setFilter] = useState("pending");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState("");
  const [selected, setSelected] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [actionError, setActionError] = useState("");

  const canReview = ["manager", "admin"].includes(role);

  const fetchApprovals = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const res = await fetch("/api/attendance/late-approvals", {
        credentials: "include",
        cache: "no-store",
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Unable to fetch requests.");
      }

      setApprovals(data.approvals || []);
    } catch (err) {
      setError(err.message || "Unable to fetch requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApprovals();
  }, [fetchApprovals]);

  const counts = useMemo(
    () => ({
      total: approvals.length,
      pending: approvals.filter((x) => x.status === "pending").length,
      approved: approvals.filter((x) => x.status === "approved").length,
      rejected: approvals.filter((x) => x.status === "rejected").length,
    }),
    [approvals]
  );

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim();

    return approvals.filter((item) => {
      const matchesStatus =
        filter === "all" || item.status === filter;

      const employeeName = item.employee?.name || item.employeeName || "";
      const employeeCode =
        item.employee?.employeeCode || item.employeeCode || "";

      const matchesSearch =
        !term ||
        employeeName.toLowerCase().includes(term) ||
        employeeCode.toLowerCase().includes(term) ||
        item.reason?.toLowerCase().includes(term) ||
        item.dateKey?.includes(term);

      return matchesStatus && matchesSearch;
    });
  }, [approvals, filter, search]);

  function openReview(item) {
    setSelected(item);
    setRemarks(item.remarks || "");
    setActionError("");
  }

  async function reviewRequest(action) {
    if (!selected) return;

    try {
      setActionLoading(selected._id);
      setActionError("");

      const res = await fetch(
        `/api/attendance/late-approvals/${selected._id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            action,
            remarks,
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Unable to review request.");
      }

      setSelected(null);
      setRemarks("");
      await fetchApprovals();
    } catch (err) {
      setActionError(err.message || "Unable to review request.");
    } finally {
      setActionLoading("");
    }
  }

  return (
    <div className="min-h-screen bg-[#F3F2EE] p-4 text-[#252521] sm:p-7 lg:p-9">
      <div className="mx-auto max-w-[1600px] space-y-7">

        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#85847C]">
              <ShieldCheck size={16} />
              Attendance / Approvals
            </div>

            <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Late arrival approvals
            </h1>

            <p className="mt-2 text-sm text-[#85847C]">
              Review employee requests and manage late arrival permissions.
            </p>
          </div>

          <button
            onClick={fetchApprovals}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[#DFDED6] bg-white px-5 py-3 text-sm font-semibold text-[#42423C] transition hover:bg-[#F9F8F5] disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh requests
          </button>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatCard
            title="Total requests"
            value={counts.total}
            icon={FileText}
            background="bg-[#E9E8DF]"
            iconBackground="bg-white/70 text-[#77766F]"
          />

          <StatCard
            title="Pending"
            value={counts.pending}
            icon={Clock3}
            background="bg-[#F8EBD6]"
            iconBackground="bg-white/70 text-[#A66F21]"
          />

          <StatCard
            title="Approved"
            value={counts.approved}
            icon={CheckCircle2}
            background="bg-[#E2EEE3]"
            iconBackground="bg-white/70 text-[#52785A]"
          />

          <StatCard
            title="Rejected"
            value={counts.rejected}
            icon={XCircle}
            background="bg-[#F4E3E0]"
            iconBackground="bg-white/70 text-[#B65D53]"
          />
        </div>

        {/* Requests Section */}
        <div className="overflow-hidden rounded-[28px] bg-white p-4 shadow-[0_4px_24px_rgba(30,30,20,0.035)] sm:p-6">

          {/* Section Header */}
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#99988F]">
                Request management
              </p>
              <h2 className="mt-2 text-xl font-semibold">
                Employee requests
              </h2>
              <p className="mt-1 text-sm text-[#85847C]">
                View and review submitted late arrival requests.
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-2xl bg-[#F5F3EC] px-4 py-3">
              <Users size={18} className="text-[#85847C]" />
              <span className="text-sm font-semibold text-[#44443D]">
                {filtered.length} requests
              </span>
            </div>
          </div>

          {/* Filters */}
          <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2">
              {filters.map((value) => (
                <button
                  key={value}
                  onClick={() => setFilter(value)}
                  className={`rounded-full px-4 py-2.5 text-sm font-semibold capitalize transition ${
                    filter === value
                      ? "bg-[#252521] text-white"
                      : "bg-[#F3F2EE] text-[#77766F] hover:bg-[#EAE9E2]"
                  }`}
                >
                  {value}
                  {value !== "all" && (
                    <span className="ml-2 opacity-70">
                      {counts[value]}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:max-w-sm">
              <Search
                size={17}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-[#99988F]"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search employee, code or date..."
                className="w-full rounded-full border border-[#E5E4DD] bg-[#FAF9F6] py-3 pl-11 pr-4 text-sm outline-none transition placeholder:text-[#AAA99F] focus:border-[#A4AF91] focus:bg-white focus:ring-4 focus:ring-[#A4AF91]/10"
              />
            </div>
          </div>

          {error && (
            <div className="mt-5 flex gap-2 rounded-2xl bg-[#FBE8E5] p-4 text-sm text-[#AE5148]">
              <AlertCircle size={18} className="shrink-0" />
              {error}
            </div>
          )}

          {/* Table */}
          {loading ? (
            <div className="py-16 text-center text-sm text-[#85847C]">
              <RefreshCw size={20} className="mx-auto mb-3 animate-spin" />
              Loading requests...
            </div>
          ) : filtered.length === 0 ? (
            <div className="mt-6">
              <EmptyState />
            </div>
          ) : (
            <>
              <div className="mt-6 hidden overflow-x-auto md:block">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-[#ECEBE5] text-[11px] uppercase tracking-[0.12em] text-[#99988F]">
                      <th className="px-4 py-4 font-semibold">Employee</th>
                      <th className="px-4 py-4 font-semibold">Date</th>
                      <th className="px-4 py-4 font-semibold">Reason</th>
                      <th className="px-4 py-4 font-semibold">Status</th>
                      <th className="px-4 py-4 text-right font-semibold">
                        Action
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {filtered.map((item) => (
                      <tr
                        key={item._id}
                        className="border-b border-[#F0EFEA] last:border-0 transition hover:bg-[#FAF9F6]"
                      >
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <EmployeeAvatar />

                            <div>
                              <p className="text-sm font-semibold text-[#33332D]">
                                {item.employee?.name ||
                                  item.employeeName ||
                                  "Employee"}
                              </p>
                              <p className="mt-1 text-xs text-[#99988F]">
                                {item.employee?.employeeCode ||
                                  item.employeeCode ||
                                  "—"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2 text-sm text-[#5F5E56]">
                            <CalendarDays
                              size={15}
                              className="text-[#99988F]"
                            />
                            {item.dateKey}
                          </div>
                        </td>

                        <td className="max-w-sm px-4 py-4">
                          <p className="line-clamp-2 text-sm leading-6 text-[#77766F]">
                            {item.reason}
                          </p>
                        </td>

                        <td className="px-4 py-4">
                          <StatusBadge status={item.status} />
                        </td>

                        <td className="px-4 py-4 text-right">
                          <button
                            onClick={() => openReview(item)}
                            className="inline-flex items-center gap-2 rounded-full border border-[#E5E4DD] bg-white px-4 py-2.5 text-xs font-semibold text-[#44443D] transition hover:border-[#C9C8BD] hover:bg-[#F5F3EC]"
                          >
                            <Eye size={15} />
                            Review
                            <ArrowUpRight size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="mt-6 space-y-3 md:hidden">
                {filtered.map((item) => (
                  <div
                    key={item._id}
                    className="rounded-[22px] border border-[#EBEAE4] bg-[#FAF9F6] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <EmployeeAvatar />
                        <div>
                          <p className="text-sm font-semibold text-[#33332D]">
                            {item.employee?.name ||
                              item.employeeName ||
                              "Employee"}
                          </p>
                          <p className="mt-1 text-xs text-[#99988F]">
                            {item.employee?.employeeCode ||
                              item.employeeCode ||
                              "—"}
                          </p>
                        </div>
                      </div>

                      <StatusBadge status={item.status} />
                    </div>

                    <div className="mt-4 flex items-center gap-2 text-xs text-[#85847C]">
                      <CalendarDays size={14} />
                      {item.dateKey}
                    </div>

                    <div className="mt-3 rounded-xl bg-white p-3">
                      <p className="text-xs font-semibold text-[#99988F]">
                        Reason
                      </p>
                      <p className="mt-1 text-sm leading-6 text-[#5F5E56]">
                        {item.reason}
                      </p>
                    </div>

                    <button
                      onClick={() => openReview(item)}
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#252521] py-3 text-sm font-semibold text-white transition hover:bg-[#42423C]"
                    >
                      <Eye size={16} />
                      Review request
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Review Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171713]/50 p-3 backdrop-blur-sm sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget && !actionLoading) {
              setSelected(null);
            }
          }}
        >
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-[28px] bg-[#F3F2EE] shadow-2xl">

            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 p-5 sm:p-7">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#99988F]">
                  Request review
                </p>
                <h2 className="mt-2 text-xl font-semibold text-[#252521]">
                  Late arrival request
                </h2>
                <p className="mt-1 text-sm text-[#85847C]">
                  Review the details and record your decision.
                </p>
              </div>

              <button
                disabled={!!actionLoading}
                onClick={() => setSelected(null)}
                className="rounded-full bg-white p-2.5 text-[#77766F] transition hover:bg-[#EAE9E2] disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-4 px-5 pb-5 sm:px-7 sm:pb-7">

              {/* Employee Information */}
              <div className="rounded-[22px] bg-white p-5">
                <div className="flex items-center gap-3">
                  <EmployeeAvatar size="large" />

                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[#33332D]">
                      {selected.employee?.name ||
                        selected.employeeName ||
                        "Employee"}
                    </p>
                    <p className="mt-1 text-xs text-[#99988F]">
                      {selected.employee?.employeeCode ||
                        selected.employeeCode ||
                        "—"}
                    </p>
                  </div>

                  <StatusBadge status={selected.status} />
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#F0EFEA] pt-4">
                  <div>
                    <p className="text-xs text-[#99988F]">Request date</p>
                    <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-[#33332D]">
                      <CalendarDays size={15} className="text-[#85847C]" />
                      {selected.dateKey}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#99988F]">Current status</p>
                    <div className="mt-1.5">
                      <StatusBadge status={selected.status} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Employee Reason */}
              <div className="rounded-[22px] bg-white p-5">
                <div className="mb-3 flex items-center gap-2">
                  <MessageSquare size={16} className="text-[#85847C]" />
                  <p className="text-sm font-semibold text-[#44443D]">
                    Employee reason
                  </p>
                </div>

                <p className="whitespace-pre-wrap text-sm leading-7 text-[#77766F]">
                  {selected.reason}
                </p>
              </div>

              {/* Remarks Input */}
              {selected.status === "pending" && canReview && (
                <div className="rounded-[22px] bg-white p-5">
                  <label className="mb-3 block text-sm font-semibold text-[#44443D]">
                    Review remarks
                    <span className="ml-1 font-normal text-[#99988F]">
                      (Optional)
                    </span>
                  </label>

                  <textarea
                    rows={4}
                    maxLength={500}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Add your remarks or feedback..."
                    className="w-full resize-none rounded-2xl border border-[#E5E4DD] bg-[#FAF9F6] p-4 text-sm leading-6 outline-none transition placeholder:text-[#AAA99F] focus:border-[#A4AF91] focus:bg-white focus:ring-4 focus:ring-[#A4AF91]/10"
                  />

                  <p className="mt-2 text-right text-xs text-[#99988F]">
                    {remarks.length}/500
                  </p>
                </div>
              )}

              {/* Existing Remarks */}
              {selected.remarks && (
                <div className="rounded-[22px] bg-[#EAE9E1] p-5">
                  <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#44443D]">
                    <MessageSquare size={16} />
                    Previous review remarks
                  </p>
                  <p className="text-sm leading-6 text-[#77766F]">
                    {selected.remarks}
                  </p>
                </div>
              )}

              {selected.status === "pending" && !canReview && (
                <div className="rounded-2xl bg-[#EAE9E1] p-4 text-sm text-[#77766F]">
                  You have read-only access to these requests.
                </div>
              )}

              {actionError && (
                <div className="flex gap-2 rounded-2xl bg-[#FBE8E5] p-4 text-sm text-[#AE5148]">
                  <AlertCircle size={18} className="shrink-0" />
                  {actionError}
                </div>
              )}

              {/* Actions */}
              {selected.status === "pending" && canReview && (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    disabled={!!actionLoading}
                    onClick={() => reviewRequest("reject")}
                    className="flex items-center justify-center gap-2 rounded-full bg-[#F4E3E0] px-4 py-3.5 text-sm font-semibold text-[#B65D53] transition hover:bg-[#EDD5D0] disabled:opacity-50"
                  >
                    <XCircle size={17} />
                    {actionLoading ? "Please wait..." : "Reject"}
                  </button>

                  <button
                    disabled={!!actionLoading}
                    onClick={() => reviewRequest("approve")}
                    className="flex items-center justify-center gap-2 rounded-full bg-[#252521] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-[#42423C] disabled:opacity-50"
                  >
                    <CheckCircle2 size={17} />
                    {actionLoading ? "Please wait..." : "Approve"}
                  </button>
                </div>
              )}

              <p className="text-center text-xs text-[#99988F]">
                Submitted{" "}
                {new Date(selected.createdAt).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                })}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
