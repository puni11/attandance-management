
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  CalendarDays,
  UserRound,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";

function normalizeCode(code) {
  return String(code || "").trim().toUpperCase();
}

function TimeValue({ label, value }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 font-semibold text-slate-900">
        {value || "Not recorded"}
      </p>
    </div>
  );
}

function CorrectionCard({ item, onReview, reviewing }) {
  const [remarks, setRemarks] = useState("");
  const [action, setAction] = useState("");

  const isRejecting = action === "reject";

  async function submitReview() {
    if (isRejecting && remarks.trim().length < 5) {
      alert("Please enter a rejection reason of at least 5 characters.");
      return;
    }

    const success = await onReview(item._id, action, remarks);

    if (success) {
      setAction("");
      setRemarks("");
    }
  }

  const typeLabels = {
    missed_check_in: "Missed Check-in",
    missed_check_out: "Missed Check-out",
    incorrect_timing: "Incorrect Timing",
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
        <div>
          <h3 className="font-semibold text-slate-900">
            {item.employeeName || "Employee"}
            {item.employeeCode ? ` · ${item.employeeCode}` : ""}
          </h3>

          <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <CalendarDays size={13} />
              {item.dateKey}
            </span>

            <span className="flex items-center gap-1">
              <Clock size={13} />
              {typeLabels[item.correctionType] || item.correctionType}
            </span>
          </div>
        </div>

        <span className="w-fit rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
          Pending Approval
        </span>
      </div>

      <div className="space-y-4 p-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Original timings
          </p>

          <div className="grid grid-cols-2 gap-3">
            <TimeValue
              label="Check-in"
              value={item.original?.checkIn}
            />

            <TimeValue
              label="Check-out"
              value={item.original?.checkOut}
            />
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Requested timings
          </p>

          <div className="grid grid-cols-2 gap-3">
            <TimeValue
              label="Requested check-in"
              value={item.requested?.checkIn}
            />

            <TimeValue
              label="Requested check-out"
              value={item.requested?.checkOut}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-100 p-3">
          <p className="mb-1 flex items-center gap-2 text-xs font-semibold text-slate-500">
            <MessageSquare size={14} />
            Employee reason
          </p>

          <p className="text-sm text-slate-700">
            {item.reason}
          </p>
        </div>

        {action && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              {isRejecting
                ? "Reason for rejection (required)"
                : "Approval remarks (optional)"}
            </label>

            <textarea
              value={remarks}
              onChange={(event) => setRemarks(event.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="Enter your remarks..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-slate-400"
            />
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          {action ? (
            <>
              <button
                type="button"
                onClick={() => setAction("")}
                disabled={reviewing}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={submitReview}
                disabled={reviewing}
                className={`rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 ${
                  isRejecting
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {reviewing
                  ? "Processing..."
                  : isRejecting
                    ? "Confirm Rejection"
                    : "Confirm Approval"}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setAction("reject")}
                disabled={reviewing}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50"
              >
                <XCircle size={16} />
                Reject
              </button>

              <button
                type="button"
                onClick={() => setAction("approve")}
                disabled={reviewing}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 size={16} />
                Approve
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CorrectionApprovalsClient({ user }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reviewingId, setReviewingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const employeeCode = normalizeCode(user?.employeeCode);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        "/api/attendance/corrections?status=pending&page=1&limit=100",
        {
          cache: "no-store",
          credentials: "include",
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load requests."
        );
      }

      // Exclude the logged-in employee's own requests.
      // This applies to HR, Managers and Admins too.
      const otherEmployeeRequests = (
        result.requests || []
      ).filter((item) => {
        const requestEmployeeCode = normalizeCode(
          item.employeeCode
        );

        return (
          employeeCode &&
          requestEmployeeCode !== employeeCode
        );
      });

      setRequests(otherEmployeeRequests);
    } catch (error) {
      setError(error.message || "Something went wrong.");
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [employeeCode]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  async function handleReview(id, action, remarks) {
    const selectedRequest = requests.find(
      (item) => String(item._id) === String(id)
    );

    // Extra client-side protection
    if (
      selectedRequest &&
      normalizeCode(selectedRequest.employeeCode) === employeeCode
    ) {
      setError("You cannot approve or reject your own request.");
      return false;
    }

    setReviewingId(id);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `/api/attendance/corrections/${id}`,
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

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Could not process request."
        );
      }

      setRequests((current) =>
        current.filter(
          (item) => String(item._id) !== String(id)
        )
      );

      setMessage(
        action === "approve"
          ? "Correction approved successfully."
          : "Correction request rejected."
      );

      return true;
    } catch (error) {
      setError(error.message || "Something went wrong.");
      return false;
    } finally {
      setReviewingId("");
    }
  }

  return (
    <div className="space-y-6 p-6 md:p-8">

      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Attendance Correction Approvals
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Review attendance correction requests submitted by other employees.
          </p>

          <p className="mt-2 text-xs text-slate-500">
            Logged in as:{" "}
            <span className="font-semibold text-slate-700">
              {user?.name || "User"}
            </span>
            {employeeCode && ` · ${employeeCode}`}
          </p>
        </div>

        <button
          type="button"
          onClick={loadRequests}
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

      {/* Summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <Clock size={20} className="text-amber-600" />

          <p className="mt-3 text-2xl font-bold text-slate-900">
            {requests.length}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Other employees' pending requests
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <UserRound size={20} className="text-slate-600" />

          <p className="mt-3 text-lg font-bold text-slate-900">
            Manager / HR / Admin
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Authorized reviewers
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <ShieldCheck size={20} className="text-emerald-600" />

          <p className="mt-3 text-lg font-bold text-slate-900">
            Self-approval blocked
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Your own requests are excluded
          </p>
        </div>
      </div>

      {/* Messages */}
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Requests */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading correction requests...
        </div>
      ) : !employeeCode ? (
        <div className="rounded-2xl border border-rose-200 bg-white p-12 text-center">
          <XCircle
            size={32}
            className="mx-auto text-rose-500"
          />

          <h2 className="mt-3 font-semibold text-slate-900">
            Employee code not found
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Please check your login session.
          </p>
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <CheckCircle2
            size={32}
            className="mx-auto text-emerald-600"
          />

          <h2 className="mt-3 font-semibold text-slate-900">
            No pending correction requests
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            There are no other employees' requests waiting for your review.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((item) => (
            <CorrectionCard
              key={item._id}
              item={item}
              onReview={handleReview}
              reviewing={reviewingId === item._id}
            />
          ))}
        </div>
      )}
    </div>
  );
}
