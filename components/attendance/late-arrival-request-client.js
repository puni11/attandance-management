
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
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
};

export default function LateArrivalRequestClient({ user }) {
  const [dateKey, setDateKey] = useState(getIndiaDate());
  const [reason, setReason] = useState("");
  const [approvals, setApprovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Logged-in employee code
  const employeeCode = user?.employeeCode;

  // Fetch only the logged-in employee's requests
  const fetchRequests = useCallback(async () => {
    if (!employeeCode) {
      setApprovals([]);
      setLoading(false);
      return;
    }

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
        throw new Error(
          data.message || "Unable to load requests."
        );
      }

      // Match logged-in employeeCode with API employeeCode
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

  // Submit late arrival request
  async function handleSubmit(e) {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!employeeCode) {
      setError("Employee information not found. Please login again.");
      return;
    }

    if (reason.trim().length < 5) {
      setError(
        "Please provide a reason of at least 5 characters."
      );
      return;
    }

    try {
      setSubmitting(true);

      const res = await fetch(
        "/api/attendance/late-approvals",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            dateKey,
            reason: reason.trim(),
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.message || "Request submission failed."
        );
      }

      setSuccess(
        data.message || "Request submitted successfully."
      );

      setReason("");

      await fetchRequests();

    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  // Statistics based only on logged-in employee requests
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
    <div className="space-y-7 p-5 sm:p-8">

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-indigo-600">
            <Clock3 size={17} />
            Attendance management
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Late arrival request
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Request permission in advance if you expect to arrive
            after your scheduled grace period.
          </p>
        </div>

        <button
          onClick={fetchRequests}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-3">

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-500">
              Total requests
            </span>
            <FileText className="text-indigo-500" size={20} />
          </div>

          <p className="mt-3 text-3xl font-bold text-slate-900">
            {approvals.length}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-amber-700">
              Pending
            </span>
            <Clock className="text-amber-600" size={20} />
          </div>

          <p className="mt-3 text-3xl font-bold text-amber-800">
            {pendingCount}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-emerald-700">
              Approved
            </span>
            <CheckCircle2
              className="text-emerald-600"
              size={20}
            />
          </div>

          <p className="mt-3 text-3xl font-bold text-emerald-800">
            {approvedCount}
          </p>
        </div>

      </div>

      {/* Request Form and History */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">

        {/* Submit Request */}
        <form
          onSubmit={handleSubmit}
          className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <div className="mb-6">
            <div className="flex size-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Clock3 size={22} />
            </div>

            <h2 className="mt-4 text-lg font-bold text-slate-900">
              Submit a request
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Requests must be submitted before your scheduled
              check-in cutoff.
            </p>
          </div>

          <div className="space-y-5">

            {/* Date */}
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Date of late arrival
              </label>

              <div className="relative">
                <CalendarDays
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="date"
                  min={getIndiaDate()}
                  value={dateKey}
                  onChange={(e) => setDateKey(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>

            {/* Reason */}
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Reason for late arrival
              </label>

              <textarea
                rows={5}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain why you will be arriving late..."
                required
                className="w-full resize-none rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />

              <p className="mt-1 text-right text-xs text-slate-400">
                {reason.length}/500
              </p>
            </div>

            {/* Error */}
            {error && (
              <div className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle
                  size={17}
                  className="mt-0.5 shrink-0"
                />
                {error}
              </div>
            )}

            {/* Success */}
            {success && (
              <div className="flex gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
                <CheckCircle2
                  size={17}
                  className="shrink-0"
                />
                {success}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting || !employeeCode}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Send size={17} />
              {submitting ? "Submitting..." : "Submit request"}
            </button>

          </div>
        </form>

        {/* My Request History */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">

          <div className="mb-5">
            <h2 className="text-lg font-bold text-slate-900">
              My request history
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Track decisions made by your manager or admin.
            </p>
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Loading requests...
            </div>
          ) : !employeeCode ? (
            <div className="rounded-xl border border-dashed border-red-200 py-12 text-center">
              <AlertCircle
                size={30}
                className="mx-auto text-red-400"
              />

              <p className="mt-3 text-sm font-semibold text-slate-700">
                Employee information unavailable
              </p>

              <p className="mt-1 text-xs text-slate-400">
                Please login again.
              </p>
            </div>
          ) : approvals.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center">
              <FileText
                size={30}
                className="mx-auto text-slate-300"
              />

              <p className="mt-3 text-sm font-semibold text-slate-700">
                No requests yet
              </p>

              <p className="mt-1 text-xs text-slate-400">
                Your submitted requests will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">

              {approvals.map((item) => (
                <div
                  key={item._id}
                  className="rounded-xl border border-slate-200 p-4 transition hover:border-indigo-200"
                >

                  <div className="flex flex-wrap items-center justify-between gap-2">

                    <p className="text-sm font-bold text-slate-900">
                      {item.dateKey}
                    </p>

                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${
                        statusStyles[item.status] ||
                        statusStyles.pending
                      }`}
                    >
                      {item.status}
                    </span>

                  </div>

                  <p className="mt-3 text-sm leading-6 text-slate-600">
                    {item.reason}
                  </p>

                  {item.remarks && (
                    <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                      <span className="font-semibold">
                        Review remarks:{" "}
                      </span>
                      {item.remarks}
                    </div>
                  )}

                  <p className="mt-3 text-xs text-slate-400">
                    Submitted{" "}
                    {new Date(item.createdAt).toLocaleString(
                      "en-IN",
                      { timeZone: "Asia/Kolkata" }
                    )}
                  </p>

                </div>
              ))}

            </div>
          )}

        </div>
      </div>
    </div>
  );
}
