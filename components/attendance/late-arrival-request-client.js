
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Clock3,
  CalendarDays,
  Send,
  RefreshCw,
  CheckCircle2,
  Clock,
  FileText,
  AlertCircle,
  CalendarCheck,
  XCircle,
  ArrowUpRight,
  MessageSquareText,
} from "lucide-react";

function getIndiaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

const statusStyles = {
  pending: "bg-[#FFF0D8] text-[#A66B16]",
  approved: "bg-[#E2F0E6] text-[#477653]",
  rejected: "bg-[#FBE5E2] text-[#B65D53]",
};

function StatCard({ label, value, icon: Icon, bg, iconBg }) {
  return (
    <div className={`rounded-[24px] ${bg} p-5 sm:p-6`}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-[#77766F]">{label}</p>
        <div className={`flex size-10 items-center justify-center rounded-2xl ${iconBg}`}>
          <Icon size={19} />
        </div>
      </div>
      <p className="mt-4 text-3xl font-semibold tracking-tight text-[#252521]">
        {value}
      </p>
    </div>
  );
}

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
        <Clock size={13} />
      )}
      {normalized}
    </span>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-[#DAD8D0] bg-[#FAF9F6] px-5 py-12 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-[#EAE9E1] text-[#77766F]">
        <FileText size={25} />
      </div>
      <p className="mt-4 font-semibold text-[#292923]">No requests yet</p>
      <p className="mt-1 max-w-xs text-sm text-[#85847C]">
        Your submitted late arrival requests will appear here.
      </p>
    </div>
  );
}

export default function LateArrivalRequestClient({ user }) {
  const [dateKey, setDateKey] = useState(getIndiaDate());
  const [reason, setReason] = useState("");
  const [approvals, setApprovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const employeeCode = user?.employeeCode;

  const fetchRequests = useCallback(async () => {
    if (!employeeCode) {
      setApprovals([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const res = await fetch("/api/attendance/late-approvals", {
        credentials: "include",
        cache: "no-store",
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Unable to load requests.");
      }

      const myRequests = (data.approvals || []).filter(
        (item) =>
          String(item.employeeCode || "").trim().toUpperCase() ===
          String(employeeCode).trim().toUpperCase()
      );

      setApprovals(myRequests);
    } catch (err) {
      setError(err.message || "Something went wrong.");
      setApprovals([]);
    } finally {
      setLoading(false);
    }
  }, [employeeCode]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!employeeCode) {
      setError("Employee information not found. Please login again.");
      return;
    }

    if (reason.trim().length < 5) {
      setError("Please provide a reason of at least 5 characters.");
      return;
    }

    try {
      setSubmitting(true);

      const res = await fetch("/api/attendance/late-approvals", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          dateKey,
          reason: reason.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Request submission failed.");
      }

      setSuccess(data.message || "Request submitted successfully.");
      setReason("");
      await fetchRequests();
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  const pendingCount = approvals.filter(
    (item) => item.status === "pending"
  ).length;

  const approvedCount = approvals.filter(
    (item) => item.status === "approved"
  ).length;

  const rejectedCount = approvals.filter(
    (item) => item.status === "rejected"
  ).length;

  return (
    <div className="min-h-screen bg-[#F3F2EE] p-4 text-[#252521] sm:p-7 lg:p-9">
      <div className="mx-auto max-w-[1500px] space-y-7">

        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#85847C]">
              <Clock3 size={16} />
              Attendance / Requests
            </div>

            <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Late arrival request
            </h1>

            <p className="mt-2 text-sm text-[#85847C]">
              Request permission when you expect to arrive after your scheduled
              check-in cutoff.
            </p>
          </div>

          <button
            onClick={fetchRequests}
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
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total requests"
            value={approvals.length}
            icon={FileText}
            bg="bg-[#E9E8DF]"
            iconBg="bg-white/70 text-[#77766F]"
          />

          <StatCard
            label="Pending"
            value={pendingCount}
            icon={Clock}
            bg="bg-[#F8EBD6]"
            iconBg="bg-white/70 text-[#B17C2D]"
          />

          <StatCard
            label="Approved"
            value={approvedCount}
            icon={CheckCircle2}
            bg="bg-[#E2EEE3]"
            iconBg="bg-white/70 text-[#57805E]"
          />

          <StatCard
            label="Rejected"
            value={rejectedCount}
            icon={XCircle}
            bg="bg-[#F4E3E0]"
            iconBg="bg-white/70 text-[#B65D53]"
          />
        </div>

        {/* Main Content */}
        <div className="grid items-start gap-6 xl:grid-cols-[0.85fr_1.15fr]">

          {/* Request Form */}
          <form
            onSubmit={handleSubmit}
            className="overflow-hidden rounded-[28px] bg-white p-5 shadow-[0_4px_24px_rgba(30,30,20,0.035)] sm:p-7"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#99988F]">
                  New request
                </p>
                <h2 className="mt-2 text-xl font-semibold">
                  Submit a request
                </h2>
                <p className="mt-1 text-sm text-[#85847C]">
                  Provide your date and reason for arriving late.
                </p>
              </div>

              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#E9EDE2] text-[#657A58]">
                <CalendarCheck size={23} />
              </div>
            </div>

            <div className="mt-7 space-y-5">
              <div>
                <label className="mb-2 block text-sm font-semibold text-[#42423C]">
                  Date of late arrival
                </label>

                <div className="relative">
                  <CalendarDays
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#99988F]"
                  />

                  <input
                    type="date"
                    min={getIndiaDate()}
                    value={dateKey}
                    onChange={(e) => setDateKey(e.target.value)}
                    required
                    className="w-full rounded-2xl border border-[#E5E4DD] bg-[#FAF9F6] py-3.5 pl-12 pr-4 text-sm text-[#33332D] outline-none transition focus:border-[#A4AF91] focus:bg-white focus:ring-4 focus:ring-[#A4AF91]/10"
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-sm font-semibold text-[#42423C]">
                    Reason for late arrival
                  </label>
                  <span className="text-xs text-[#99988F]">
                    {reason.length}/500
                  </span>
                </div>

                <textarea
                  rows={6}
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Explain why you will be arriving late..."
                  required
                  className="w-full resize-none rounded-2xl border border-[#E5E4DD] bg-[#FAF9F6] p-4 text-sm leading-6 text-[#33332D] outline-none transition placeholder:text-[#AAA99F] focus:border-[#A4AF91] focus:bg-white focus:ring-4 focus:ring-[#A4AF91]/10"
                />
              </div>

              <div className="rounded-2xl bg-[#F5F3EC] p-4">
                <div className="flex gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#88856D]">
                    <Clock3 size={17} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#44443D]">
                      Important reminder
                    </p>
                    <p className="mt-1 text-xs leading-5 text-[#85847C]">
                      Requests should be submitted before your scheduled
                      check-in cutoff. Approval is subject to manager or admin
                      review.
                    </p>
                  </div>
                </div>
              </div>

              {error && (
                <div className="flex gap-2 rounded-2xl bg-[#FBE8E5] p-4 text-sm text-[#AE5148]">
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  {error}
                </div>
              )}

              {success && (
                <div className="flex gap-2 rounded-2xl bg-[#E5F1E6] p-4 text-sm text-[#477653]">
                  <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                  {success}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !employeeCode}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#252521] px-5 py-4 text-sm font-semibold text-white transition hover:bg-[#42423C] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send size={17} />
                {submitting ? "Submitting request..." : "Submit request"}
                {!submitting && <ArrowUpRight size={16} />}
              </button>
            </div>
          </form>

          {/* Request History */}
          <div className="rounded-[28px] bg-white p-5 shadow-[0_4px_24px_rgba(30,30,20,0.035)] sm:p-7">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#99988F]">
                  Your activity
                </p>
                <h2 className="mt-2 text-xl font-semibold">
                  Request history
                </h2>
                <p className="mt-1 text-sm text-[#85847C]">
                  Track the status of your submitted requests.
                </p>
              </div>

              <div className="flex size-11 items-center justify-center rounded-2xl bg-[#EAE9F1] text-[#77718D]">
                <MessageSquareText size={21} />
              </div>
            </div>

            <div className="mt-6">
              {loading ? (
                <div className="py-16 text-center text-sm text-[#85847C]">
                  <RefreshCw size={20} className="mx-auto mb-3 animate-spin" />
                  Loading requests...
                </div>
              ) : !employeeCode ? (
                <div className="rounded-2xl border border-dashed border-[#E5BDB7] bg-[#FDF3F1] py-12 text-center">
                  <AlertCircle size={28} className="mx-auto text-[#B65D53]" />
                  <p className="mt-3 text-sm font-semibold">
                    Employee information unavailable
                  </p>
                  <p className="mt-1 text-xs text-[#85847C]">
                    Please login again.
                  </p>
                </div>
              ) : approvals.length === 0 ? (
                <EmptyState />
              ) : (
                <div className="space-y-3">
                  {approvals.map((item) => (
                    <div
                      key={item._id}
                      className="rounded-[20px] border border-[#EBEAE4] bg-[#FAF9F6] p-4 transition hover:border-[#D5D5C9] sm:p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-[#99988F]">
                            Late arrival date
                          </p>
                          <p className="mt-1 text-sm font-semibold text-[#33332D]">
                            {item.dateKey}
                          </p>
                        </div>

                        <StatusBadge status={item.status} />
                      </div>

                      <div className="mt-4 border-t border-[#EAE9E2] pt-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#99988F]">
                          Reason
                        </p>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#5F5E56]">
                          {item.reason}
                        </p>
                      </div>

                      {item.remarks && (
                        <div className="mt-4 rounded-2xl bg-[#F0EEE8] p-4">
                          <p className="text-xs font-semibold text-[#77766F]">
                            Review remarks
                          </p>
                          <p className="mt-1 text-sm leading-6 text-[#5F5E56]">
                            {item.remarks}
                          </p>
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#99988F]">
                        <span className="flex items-center gap-1.5">
                          <Clock3 size={13} />
                          Submitted
                        </span>
                        <span>
                          {new Date(item.createdAt).toLocaleString("en-IN", {
                            timeZone: "Asia/Kolkata",
                          })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
