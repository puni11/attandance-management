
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
} from "lucide-react";

const statusStyles = {
  pending: "border-amber-200 bg-amber-50 text-amber-700",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-700",
  rejected: "border-red-200 bg-red-50 text-red-700",
};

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

      const res = await fetch(
        "/api/attendance/late-approvals",
        {
          credentials: "include",
          cache: "no-store",
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Unable to fetch requests.");
      }

      setApprovals(data.approvals || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApprovals();
  }, [fetchApprovals]);

  const counts = useMemo(() => ({
    total: approvals.length,
    pending: approvals.filter((x) => x.status === "pending").length,
    approved: approvals.filter((x) => x.status === "approved").length,
    rejected: approvals.filter((x) => x.status === "rejected").length,
  }), [approvals]);

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim();

    return approvals.filter((item) => {
      const matchesStatus =
        filter === "all" || item.status === filter;

      const employeeName = item.employee?.name || item.employeeName || "";
      const employeeCode = item.employee?.employeeCode || item.employeeCode || "";

      const matchesSearch =
        !term ||
        employeeName.toLowerCase().includes(term) ||
        employeeCode.toLowerCase().includes(term) ||
        item.reason?.toLowerCase().includes(term) ||
        item.dateKey?.includes(term);

      return matchesStatus && matchesSearch;
    });
  }, [approvals, filter, search]);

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
      setActionError(err.message);
    } finally {
      setActionLoading("");
    }
  }

  return (
    <div className="space-y-7 p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-indigo-600">
            <ShieldCheck size={17} />
            Attendance management
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Late arrival approvals
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Review employee requests for permission to arrive late.
          </p>
        </div>

        <button
          onClick={fetchApprovals}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          title="Total requests"
          value={counts.total}
          icon={<FileText size={20} />}
          color="indigo"
        />

        <StatCard
          title="Pending"
          value={counts.pending}
          icon={<Clock3 size={20} />}
          color="amber"
        />

        <StatCard
          title="Approved"
          value={counts.approved}
          icon={<CheckCircle2 size={20} />}
          color="emerald"
        />

        <StatCard
          title="Rejected"
          value={counts.rejected}
          icon={<XCircle size={20} />}
          color="red"
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {["pending", "approved", "rejected", "all"].map((value) => (
              <button
                key={value}
                onClick={() => setFilter(value)}
                className={`rounded-xl px-4 py-2 text-sm font-semibold capitalize transition ${
                  filter === value
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {value}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:max-w-xs">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee or date..."
              className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        {error && (
          <div className="mt-4 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle size={17} />
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">
            Loading requests...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <FileText size={32} className="mx-auto text-slate-300" />
            <p className="mt-3 font-semibold text-slate-700">
              No requests found
            </p>
            <p className="mt-1 text-sm text-slate-400">
              Try changing your filters or search.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-5 hidden overflow-x-auto md:block">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase tracking-wider text-slate-400">
                    <th className="px-3 py-4 font-semibold">Employee</th>
                    <th className="px-3 py-4 font-semibold">Date</th>
                    <th className="px-3 py-4 font-semibold">Reason</th>
                    <th className="px-3 py-4 font-semibold">Status</th>
                    <th className="px-3 py-4 text-right font-semibold">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filtered.map((item) => (
                    <tr
                      key={item._id}
                      className="border-b border-slate-50 last:border-0 hover:bg-slate-50/70"
                    >
                      <td className="px-3 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                            <UserRound size={18} />
                          </div>

                          <div>
                            <p className="text-sm font-semibold text-slate-800">
                              {item.employee?.name || item.employeeName || "Employee"}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-400">
                              {item.employee?.employeeCode || item.employeeCode || "—"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-4 text-sm text-slate-600">
                        {item.dateKey}
                      </td>

                      <td className="max-w-xs px-3 py-4">
                        <p className="line-clamp-2 text-sm text-slate-600">
                          {item.reason}
                        </p>
                      </td>

                      <td className="px-3 py-4">
                        <StatusBadge status={item.status} />
                      </td>

                      <td className="px-3 py-4 text-right">
                        <button
                          onClick={() => {
                            setSelected(item);
                            setRemarks(item.remarks || "");
                            setActionError("");
                          }}
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Eye size={15} />
                          Review
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 space-y-3 md:hidden">
              {filtered.map((item) => (
                <div
                  key={item._id}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {item.employee?.name || item.employeeName || "Employee"}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {item.employee?.employeeCode || item.employeeCode || "—"}
                      </p>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>

                  <p className="mt-3 text-sm text-slate-600">
                    {item.reason}
                  </p>

                  <p className="mt-3 flex items-center gap-2 text-xs text-slate-400">
                    <CalendarDays size={14} />
                    {item.dateKey}
                  </p>

                  <button
                    onClick={() => {
                      setSelected(item);
                      setRemarks(item.remarks || "");
                      setActionError("");
                    }}
                    className="mt-4 w-full rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700"
                  >
                    Review request
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 p-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Review late-arrival request
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Review the employee's reason and make a decision.
                </p>
              </div>

              <button
                onClick={() => setSelected(null)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="rounded-xl bg-slate-50 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
                    <UserRound size={20} />
                  </div>

                  <div>
                    <p className="font-semibold text-slate-900">
                      {selected.employee?.name || selected.employeeName || "Employee"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {selected.employee?.employeeCode || selected.employeeCode || "—"}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-slate-400">Request date</p>
                    <p className="mt-1 text-sm font-semibold text-slate-800">
                      {selected.dateKey}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">Status</p>
                    <div className="mt-1">
                      <StatusBadge status={selected.status} />
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm font-semibold text-slate-700">
                  Employee reason
                </p>
                <div className="rounded-xl border border-slate-200 p-4 text-sm leading-6 text-slate-600">
                  {selected.reason}
                </div>
              </div>

              {selected.status === "pending" && canReview && (
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Review remarks
                  </label>

                  <textarea
                    rows={3}
                    maxLength={500}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Add remarks (optional)..."
                    className="w-full resize-none rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
              )}

              {selected.remarks && (
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <MessageSquare size={15} />
                    Review remarks
                  </p>
                  <p className="text-sm text-slate-600">
                    {selected.remarks}
                  </p>
                </div>
              )}

              {selected.status === "pending" && !canReview && (
                <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                  You have read-only access to these requests.
                </div>
              )}

              {actionError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {actionError}
                </div>
              )}

              {selected.status === "pending" && canReview && (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    disabled={!!actionLoading}
                    onClick={() => reviewRequest("reject")}
                    className="flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                  >
                    <XCircle size={17} />
                    {actionLoading ? "Please wait..." : "Reject"}
                  </button>

                  <button
                    disabled={!!actionLoading}
                    onClick={() => reviewRequest("approve")}
                    className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 size={17} />
                    {actionLoading ? "Please wait..." : "Approve"}
                  </button>
                </div>
              )}

              <p className="text-center text-xs text-slate-400">
                Submitted {new Date(selected.createdAt).toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ title, value, icon, color }) {
  const colors = {
    indigo: "bg-indigo-50 text-indigo-600",
    amber: "bg-amber-50 text-amber-600",
    emerald: "bg-emerald-50 text-emerald-600",
    red: "bg-red-50 text-red-600",
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-500">{title}</span>
        <div className={`flex size-10 items-center justify-center rounded-xl ${colors[color]}`}>
          {icon}
        </div>
      </div>
      <p className="mt-3 text-3xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold capitalize ${
        statusStyles[status] || statusStyles.pending
      }`}
    >
      {status}
    </span>
  );
}
