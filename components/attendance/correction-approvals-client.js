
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
  ArrowRight,
  AlertCircle,
  CalendarCheck,
  Timer,
  FileClock,
  Send,
} from "lucide-react";

function normalizeCode(code) {
  return String(code || "").trim().toUpperCase();
}

const typeLabels = {
  missed_check_in: "Missed Check-in",
  missed_check_out: "Missed Check-out",
  incorrect_timing: "Incorrect Timing",
};

function TimeValue({ label, value, variant = "default" }) {
  const styles = {
    default: "bg-[#F3F2EE] text-[#33332D]",
    requested: "bg-[#E5EEE2] text-[#52785A]",
  };

  return (
    <div className={`rounded-2xl p-3.5 ${styles[variant]}`}>
      <p className="text-xs opacity-70">{label}</p>
      <p className="mt-2 text-sm font-semibold">
        {value || "Not recorded"}
      </p>
    </div>
  );
}

function CorrectionCard({ item, onReview, reviewing }) {
  const [remarks, setRemarks] = useState("");
  const [action, setAction] = useState("");
  const [validationError, setValidationError] = useState("");

  const isRejecting = action === "reject";

  async function submitReview() {
    setValidationError("");

    if (!action) return;

    if (isRejecting && remarks.trim().length < 5) {
      setValidationError(
        "Please enter a rejection reason of at least 5 characters."
      );
      return;
    }

    const success = await onReview(item._id, action, remarks);

    if (success) {
      setAction("");
      setRemarks("");
    }
  }

  return (
    <div className="overflow-hidden rounded-[26px] border border-[#EAE9E2] bg-white shadow-[0_4px_20px_rgba(30,30,20,0.025)]">

      {/* Employee Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#F0EFEA] p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#E9E8DF] text-[#77766F]">
            <UserRound size={22} />
          </div>

          <div className="min-w-0">
            <h3 className="font-semibold text-[#292923]">
              {item.employeeName || "Employee"}
            </h3>

            <p className="mt-1 text-xs text-[#99988F]">
              {item.employeeCode || "No employee code"}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#85847C]">
              <span className="flex items-center gap-1.5">
                <CalendarDays size={13} />
                {item.dateKey}
              </span>

              <span className="flex items-center gap-1.5">
                <Clock size={13} />
                {typeLabels[item.correctionType] || item.correctionType}
              </span>
            </div>
          </div>
        </div>

        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#F8EBD6] px-3.5 py-2 text-xs font-semibold text-[#A66F21]">
          <Clock size={14} />
          Pending approval
        </span>
      </div>

      <div className="space-y-5 p-5 sm:p-6">

        {/* Timing Comparison */}
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#99988F]">
              Attendance timing comparison
            </p>

            <span className="rounded-full bg-[#F3F2EE] px-3 py-1 text-[11px] font-medium text-[#85847C]">
              Original vs Requested
            </span>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">

            {/* Original */}
            <div className="rounded-[20px] bg-[#F7F6F2] p-4">
              <div className="mb-3 flex items-center gap-2">
                <div className="flex size-8 items-center justify-center rounded-xl bg-[#E9E8DF] text-[#77766F]">
                  <Clock size={16} />
                </div>

                <div>
                  <p className="text-sm font-semibold text-[#44443D]">
                    Original timings
                  </p>
                  <p className="text-[11px] text-[#99988F]">
                    Recorded attendance
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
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

            {/* Requested */}
            <div className="rounded-[20px] bg-[#F0F4EC] p-4">
              <div className="mb-3 flex items-center gap-2">
                <div className="flex size-8 items-center justify-center rounded-xl bg-white text-[#66815E]">
                  <CalendarCheck size={16} />
                </div>

                <div>
                  <p className="text-sm font-semibold text-[#52785A]">
                    Requested timings
                  </p>
                  <p className="text-[11px] text-[#84947E]">
                    Employee correction
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <TimeValue
                  label="Check-in"
                  value={item.requested?.checkIn}
                  variant="requested"
                />

                <TimeValue
                  label="Check-out"
                  value={item.requested?.checkOut}
                  variant="requested"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Reason */}
        <div className="rounded-[20px] border border-[#ECEBE5] p-4 sm:p-5">
          <div className="mb-2 flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-xl bg-[#EAE9F1] text-[#77718D]">
              <MessageSquare size={15} />
            </div>

            <p className="text-sm font-semibold text-[#44443D]">
              Employee reason
            </p>
          </div>

          <p className="whitespace-pre-wrap text-sm leading-6 text-[#77766F]">
            {item.reason || "No reason provided."}
          </p>
        </div>

        {/* Review Input */}
        {action && (
          <div className="rounded-[20px] bg-[#F7F6F2] p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <label className="text-sm font-semibold text-[#44443D]">
                {isRejecting
                  ? "Reason for rejection"
                  : "Approval remarks"}
              </label>

              <span className="text-xs text-[#99988F]">
                {isRejecting ? "Required" : "Optional"}
              </span>
            </div>

            <textarea
              value={remarks}
              onChange={(event) => {
                setRemarks(event.target.value);
                setValidationError("");
              }}
              rows={3}
              maxLength={1000}
              placeholder={
                isRejecting
                  ? "Explain why this correction is being rejected..."
                  : "Add approval remarks (optional)..."
              }
              className="w-full resize-none rounded-2xl border border-[#E5E4DD] bg-white p-4 text-sm leading-6 outline-none transition placeholder:text-[#AAA99F] focus:border-[#A4AF91] focus:ring-4 focus:ring-[#A4AF91]/10"
            />

            {validationError && (
              <p className="mt-2 flex items-center gap-2 text-xs text-[#B65D53]">
                <AlertCircle size={14} />
                {validationError}
              </p>
            )}

            <p className="mt-2 text-right text-xs text-[#99988F]">
              {remarks.length}/1000
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col-reverse gap-3 border-t border-[#F0EFEA] pt-4 sm:flex-row sm:items-center sm:justify-between">

          <div className="text-xs text-[#99988F]">
            {action
              ? "Confirm your decision below."
              : "Review the requested changes before taking action."}
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            {action ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setAction("");
                    setRemarks("");
                    setValidationError("");
                  }}
                  disabled={reviewing}
                  className="rounded-full border border-[#E5E4DD] bg-white px-5 py-3 text-sm font-semibold text-[#77766F] transition hover:bg-[#F3F2EE] disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={submitReview}
                  disabled={reviewing}
                  className={`inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-white transition disabled:opacity-50 ${
                    isRejecting
                      ? "bg-[#B65D53] hover:bg-[#A44D45]"
                      : "bg-[#52785A] hover:bg-[#42674A]"
                  }`}
                >
                  {reviewing ? (
                    <RefreshCw size={16} className="animate-spin" />
                  ) : isRejecting ? (
                    <XCircle size={16} />
                  ) : (
                    <CheckCircle2 size={16} />
                  )}

                  {reviewing
                    ? "Processing..."
                    : isRejecting
                      ? "Confirm rejection"
                      : "Confirm approval"}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setAction("reject")}
                  disabled={reviewing}
                  className="inline-flex items-center gap-2 rounded-full bg-[#F4E3E0] px-5 py-3 text-sm font-semibold text-[#B65D53] transition hover:bg-[#EDD5D0] disabled:opacity-50"
                >
                  <XCircle size={16} />
                  Reject
                </button>

                <button
                  type="button"
                  onClick={() => setAction("approve")}
                  disabled={reviewing}
                  className="inline-flex items-center gap-2 rounded-full bg-[#252521] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#42423C] disabled:opacity-50"
                >
                  <CheckCircle2 size={16} />
                  Approve
                </button>
              </>
            )}
          </div>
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
        throw new Error(result.message || "Unable to load requests.");
      }

      const otherEmployeeRequests = (result.requests || []).filter(
        (item) => {
          const requestEmployeeCode = normalizeCode(item.employeeCode);

          return (
            employeeCode &&
            requestEmployeeCode !== employeeCode
          );
        }
      );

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
        throw new Error(result.message || "Could not process request.");
      }

      setRequests((current) =>
        current.filter((item) => String(item._id) !== String(id))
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
    <div className="min-h-screen bg-[#F3F2EE] p-4 text-[#252521] sm:p-7 lg:p-9">
      <div className="mx-auto max-w-[1500px] space-y-7">

        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#85847C]">
              <ShieldCheck size={16} />
              Attendance / Approvals
            </div>

            <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Attendance corrections
            </h1>

            <p className="mt-2 text-sm text-[#85847C]">
              Review and manage attendance correction requests from employees.
            </p>

            <p className="mt-2 text-xs text-[#99988F]">
              Logged in as{" "}
              <span className="font-semibold text-[#55544D]">
                {user?.name || "User"}
              </span>
              {employeeCode && ` · ${employeeCode}`}
            </p>
          </div>

          <button
            type="button"
            onClick={loadRequests}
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

        {/* Summary */}
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            title="Pending corrections"
            value={requests.length}
            description="Other employees' requests"
            icon={FileClock}
            background="bg-[#F8EBD6]"
            iconBackground="bg-white/70 text-[#A66F21]"
          />

          <StatCard
            title="Authorized reviewers"
            value="Manager / HR / Admin"
            description="Authorized to review requests"
            icon={UserRound}
            background="bg-[#E9E8DF]"
            iconBackground="bg-white/70 text-[#77766F]"
          />

          <StatCard
            title="Self-approval protection"
            value="Enabled"
            description="Your own requests are excluded"
            icon={ShieldCheck}
            background="bg-[#E2EEE3]"
            iconBackground="bg-white/70 text-[#52785A]"
          />
        </div>

        {/* Notifications */}
        {message && (
          <div className="flex items-center gap-3 rounded-2xl bg-[#E2EEE3] p-4 text-sm font-medium text-[#52785A]">
            <CheckCircle2 size={18} />
            {message}
          </div>
        )}

        {error && (
          <div className="flex items-center gap-3 rounded-2xl bg-[#F4E3E0] p-4 text-sm font-medium text-[#B65D53]">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {/* Request List */}
        <div>
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#99988F]">
                Review queue
              </p>
              <h2 className="mt-2 text-xl font-semibold">
                Pending correction requests
              </h2>
              <p className="mt-1 text-sm text-[#85847C]">
                Compare original attendance with the requested changes.
              </p>
            </div>

            <div className="flex w-fit items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-[#55544D]">
              <FileClock size={16} className="text-[#85847C]" />
              {requests.length} pending
            </div>
          </div>

          {loading ? (
            <div className="rounded-[26px] bg-white p-14 text-center text-sm text-[#85847C]">
              <RefreshCw
                size={22}
                className="mx-auto mb-3 animate-spin"
              />
              Loading correction requests...
            </div>
          ) : !employeeCode ? (
            <div className="rounded-[26px] bg-white p-12 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#F4E3E0] text-[#B65D53]">
                <XCircle size={27} />
              </div>

              <h2 className="mt-4 font-semibold text-[#33332D]">
                Employee code not found
              </h2>

              <p className="mt-1 text-sm text-[#85847C]">
                Please check your login session.
              </p>
            </div>
          ) : requests.length === 0 ? (
            <div className="rounded-[26px] bg-white p-12 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#E2EEE3] text-[#52785A]">
                <CheckCircle2 size={27} />
              </div>

              <h2 className="mt-4 font-semibold text-[#33332D]">
                All caught up!
              </h2>

              <p className="mt-1 text-sm text-[#85847C]">
                There are no other employees' correction requests waiting for review.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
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
      </div>
    </div>
  );
}

function StatCard({
  title,
  value,
  description,
  icon: Icon,
  background,
  iconBackground,
}) {
  return (
    <div className={`rounded-[24px] p-5 sm:p-6 ${background}`}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-[#77766F]">{title}</p>

        <div className={`flex size-10 items-center justify-center rounded-2xl ${iconBackground}`}>
          <Icon size={19} />
        </div>
      </div>

      <p className="mt-4 text-2xl font-semibold tracking-tight text-[#252521]">
        {value}
      </p>

      <p className="mt-1 text-xs text-[#85847C]">
        {description}
      </p>
    </div>
  );
}
