"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  CalendarCheck,
  Clock3,
  Plane,
  Plus,
  RefreshCw,
  X,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowUpRight,
  FileText,
  CalendarRange,
  Send,
  Loader2,
  Wallet,
} from "lucide-react";

/* ---------- style tokens (shared with the dashboard) ---------- */

const card =
  "rounded-[24px] border border-[#EEECE5] bg-white";

const inputClass =
  "h-12 w-full rounded-[13px] border border-[#E8E5DC] bg-[#F8F7F2] px-3.5 text-sm text-[#30302A] placeholder:text-[#A09E94] outline-none transition focus:border-[#B8B3A5] focus:bg-white focus:ring-2 focus:ring-[#E8E5DC]";

const pillDark =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#24241F] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#44433B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9D5C9] disabled:opacity-60";

const pillLight =
  "inline-flex items-center justify-center gap-2 rounded-full border border-[#E8E5DC] bg-white px-4 py-2.5 text-sm font-medium text-[#44433B] transition hover:bg-[#F8F7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9D5C9] disabled:opacity-50";

const initialForm = {
  startDate: "",
  endDate: "",
  duration: "full_day",
  halfDayPeriod: "",
  reason: "",
};

const statusConfig = {
  pending: {
    label: "Pending",
    className: "bg-[#F8F0D9] text-[#92712C]",
    icon: Clock3,
  },
  processing: {
    label: "Processing",
    className: "bg-[#E8F1F5] text-[#4D7180]",
    icon: Loader2,
  },
  approved: {
    label: "Approved",
    className: "bg-[#EEF2DF] text-[#596B36]",
    icon: CheckCircle2,
  },
  rejected: {
    label: "Rejected",
    className: "bg-red-100 text-[#B85C53]",
    icon: XCircle,
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-[#F0EFE9] text-[#66655D]",
    icon: X,
  },
};

function formatDate(date) {
  if (!date) return "—";

  const value = new Date(`${date}T00:00:00`);

  if (Number.isNaN(value.getTime())) return date;

  return value.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getErrorMessage(data) {
  return data?.message || data?.error || "Something went wrong.";
}

export default function LeavesClient() {
  const [leaves, setLeaves] = useState([]);
  const [balance, setBalance] = useState(null);
  const [form, setForm] = useState(initialForm);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [leaveResponse, balanceResponse] = await Promise.all([
        fetch("/api/leaves?page=1&limit=100", { cache: "no-store" }),
        fetch("/api/leaves/balance", { cache: "no-store" }),
      ]);

      const leaveData = await leaveResponse.json();
      const balanceData = await balanceResponse.json();

      if (!leaveResponse.ok) {
        throw new Error(getErrorMessage(leaveData));
      }

      if (!balanceResponse.ok) {
        throw new Error(getErrorMessage(balanceData));
      }

      setLeaves(leaveData.leaves || []);

      setBalance(
        balanceData.balance ||
          balanceData.leaveBalance ||
          balanceData
      );
    } catch (err) {
      setError(err.message || "Unable to load leave details.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function updateForm(key, value) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  function closeForm() {
    setShowForm(false);
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.startDate || !form.endDate) {
      setError("Please select leave dates.");
      return;
    }

    if (form.endDate < form.startDate) {
      setError("End date cannot be before start date.");
      return;
    }

    if (
      form.duration === "half_day" &&
      (!form.halfDayPeriod || form.startDate !== form.endDate)
    ) {
      setError("Half-day leave must be for a single date.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          halfDayPeriod:
            form.duration === "half_day" ? form.halfDayPeriod : null,
          reason: form.reason.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(getErrorMessage(data));
      }

      setSuccess("Leave application submitted successfully.");
      setForm(initialForm);
      setShowForm(false);

      await loadData();
    } catch (err) {
      setError(err.message || "Unable to submit leave.");
    } finally {
      setSubmitting(false);
    }
  }

  async function cancelLeave(id) {
    if (!window.confirm("Are you sure you want to cancel this leave?")) {
      return;
    }

    setActionId(id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/leaves/${id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(getErrorMessage(data));
      }

      setSuccess("Leave application cancelled.");
      await loadData();
    } catch (err) {
      setError(err.message || "Unable to cancel leave.");
    } finally {
      setActionId(null);
    }
  }

  const total = Number(balance?.total ?? balance?.allocated ?? 12);
  const used = Number(balance?.used ?? 0);
  const available = Number(
    balance?.balance ?? balance?.available ?? total - used
  );

  const usagePercentage =
    total > 0 ? Math.min((used / total) * 100, 100) : 0;

  const pendingCount = leaves.filter(
    (leave) => leave.status === "pending" || leave.status === "processing"
  ).length;

  const approvedCount = leaves.filter(
    (leave) => leave.status === "approved"
  ).length;

  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-[#F3F2EE] p-4 sm:p-6 lg:p-8">
      {/* pastel glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -right-24 -top-32 h-[400px] w-[560px] rounded-full bg-gradient-to-br from-pink-200 via-amber-100 to-sky-200 opacity-70 blur-3xl" />
        <div className="absolute -left-24 bottom-0 h-[300px] w-[420px] rounded-full bg-[#EEF2DF] opacity-70 blur-3xl" />
      </div>

      <div className="mx-auto max-w-[1500px] space-y-5">
        {/* Header */}
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
          <div>
            <h1 className="text-3xl font-medium tracking-tight text-[#252521] sm:text-[40px]">
              Leave Management
            </h1>
            <p className="mt-1.5 text-sm text-[#85847C]">
              Manage your time off, apply for leaves and track your requests.
            </p>
          </div>

          <button onClick={() => setShowForm(true)} className={pillDark}>
            <Plus size={16} />
            Apply for leave
          </button>
        </div>

        {/* Alerts */}
        {error && !showForm && (
          <div
            role="alert"
            className="flex items-center gap-3 rounded-2xl bg-[#FBEFEC] p-4 text-sm text-[#B85C53]"
          >
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-2xl bg-[#EEF2DF] p-4 text-sm text-lime-900"
          >
            <CheckCircle2 size={18} />
            {success}
          </div>
        )}

        {/* Summary */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total annual leaves"
            value={total}
            unit="days"
            subtitle="Your yearly allocation"
            icon={CalendarDays}
          />
          <SummaryCard
            title="Leaves used"
            value={used}
            unit="days"
            subtitle="Approved leave days"
            icon={CalendarCheck}
            tone="peach"
          />
          <SummaryCard
            title="Available balance"
            value={available}
            unit="days"
            subtitle="Remaining leave days"
            icon={Wallet}
            tone="mint"
          />
          <SummaryCard
            title="Awaiting approval"
            value={pendingCount}
            unit="requests"
            subtitle={`${approvedCount} approved applications`}
            icon={Clock3}
            tone="lavender"
          />
        </div>

        {/* Balance overview */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <section className={`${card} p-6 xl:col-span-2`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-medium text-[#252521]">
                  Annual Leave Overview
                </h2>
                <p className="mt-1 text-xs text-[#85847C]">
                  Your leave consumption for the current year
                </p>
              </div>

              <span className="rounded-full bg-lime-200 px-3 py-1 text-xs font-medium text-lime-900">
                {new Date().getFullYear()}
              </span>
            </div>

            <div className="mt-7 flex flex-col gap-8 sm:flex-row sm:items-center">
              <Ring value={usagePercentage} />

              <div className="flex-1">
                <p className="text-5xl font-medium tabular-nums tracking-tight text-[#252521]">
                  {available}
                  <span className="ml-2 text-base font-normal text-[#96948A]">
                    days left
                  </span>
                </p>
                <p className="mt-2 text-sm text-[#85847C]">
                  Out of {total} allocated days
                </p>

                <div className="mt-6 h-3 overflow-hidden rounded-full bg-[#F0EFE9]">
                  <div
                    className="h-full rounded-full bg-[#B8C78D] transition-all"
                    style={{ width: `${usagePercentage}%` }}
                  />
                </div>

                <div className="mt-3 flex justify-between text-xs text-[#85847C]">
                  <span>{used} days used</span>
                  <span>{available} days remaining</span>
                </div>
              </div>
            </div>
          </section>

          {/* Promo card */}
          <section className="relative overflow-hidden rounded-[24px] bg-[#292923] p-6 text-white">
            <svg
              aria-hidden="true"
              viewBox="0 0 300 200"
              className="pointer-events-none absolute -right-12 -top-4 h-48 w-80 opacity-90"
            >
              <path
                d="M0 150 C 60 40, 150 20, 200 80 S 280 160, 300 90"
                fill="none"
                stroke="#d9f26b"
                strokeWidth="30"
                strokeLinecap="round"
              />
            </svg>

            <div className="relative flex h-full min-h-[240px] flex-col justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#252521]">
                <Plane size={21} />
              </div>

              <div>
                <h3 className="text-xl font-medium">Plan your time off</h3>
                <p className="mt-2 text-sm leading-6 text-[#C6C3B9]">
                  Submit your leave request in advance and keep your manager informed.
                </p>

                <button
                  onClick={() => setShowForm(true)}
                  className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#DCE8B9] px-5 py-2.5 text-sm font-medium text-[#252521] transition hover:bg-[#D0DFA4] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#DCE8B9]"
                >
                  Apply now
                  <ArrowUpRight size={15} />
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* History */}
        <section className={`${card} overflow-hidden`}>
          <div className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-medium text-[#252521]">
                Leave Applications
              </h2>
              <p className="mt-1 text-xs text-[#85847C]">
                Your complete leave request history
              </p>
            </div>

            <button onClick={loadData} disabled={loading} className={pillLight}>
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-3 p-16 text-sm text-[#85847C]">
              <Loader2 size={20} className="animate-spin" />
              Loading applications...
            </div>
          ) : leaves.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-lime-200 text-[#393830]">
                <CalendarRange size={24} />
              </div>
              <h3 className="font-medium text-[#252521]">
                No leave applications yet
              </h3>
              <p className="mt-2 max-w-sm text-sm text-[#85847C]">
                Your leave requests will appear here once you submit an application.
              </p>
              <button onClick={() => setShowForm(true)} className={`${pillDark} mt-5`}>
                <Plus size={16} />
                Apply for your first leave
              </button>
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto px-5 lg:block">
                <table className="w-full text-left">
                  <thead className="text-xs text-[#96948A]">
                    <tr>
                      <th className="pb-3 pr-4 font-normal">Leave period</th>
                      <th className="pb-3 pr-4 font-normal">Leave type</th>
                      <th className="pb-3 pr-4 font-normal">Days</th>
                      <th className="pb-3 pr-4 font-normal">Reason</th>
                      <th className="pb-3 pr-4 font-normal">Status</th>
                      <th className="pb-3 pr-4 font-normal">Remarks</th>
                      <th className="pb-3 text-right font-normal">Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {leaves.map((leave) => (
                      <tr
                        key={leave._id}
                        className="border-t border-[#EEECE5] transition hover:bg-[#FAF9F6]"
                      >
                        <td className="py-4 pr-4">
                          <p className="text-sm font-medium text-[#252521]">
                            {formatDate(leave.startDate)}
                          </p>
                          {leave.startDate !== leave.endDate && (
                            <p className="mt-1 text-xs text-[#96948A]">
                              to {formatDate(leave.endDate)}
                            </p>
                          )}
                        </td>

                        <td className="py-4 pr-4 text-sm text-[#66655D]">
                          {leave.duration === "half_day"
                            ? `Half Day · ${leave.halfDayPeriod === "first_half" ? "First" : "Second"}`
                            : "Full Day"}
                        </td>

                        <td className="py-4 pr-4 text-sm font-medium tabular-nums text-[#252521]">
                          {leave.days ?? "—"}
                        </td>

                        <td className="max-w-[190px] py-4 pr-4 text-sm text-[#85847C]">
                          <p className="line-clamp-2">{leave.reason}</p>
                        </td>

                        <td className="py-4 pr-4">
                          <StatusBadge status={leave.status} />
                        </td>

                        <td className="max-w-[180px] py-4 pr-4 text-sm text-[#85847C]">
                          {leave.managerRemarks || "—"}
                        </td>

                        <td className="py-4 text-right">
                          {leave.status === "pending" ? (
                            <button
                              onClick={() => cancelLeave(leave._id)}
                              disabled={actionId === leave._id}
                              className="rounded-full px-3 py-1.5 text-xs font-medium text-[#B85C53] transition hover:bg-[#FBEFEC] disabled:opacity-50"
                            >
                              {actionId === leave._id ? "Cancelling..." : "Cancel"}
                            </button>
                          ) : (
                            <span className="text-[#C6C3B9]">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="space-y-3 p-4 lg:hidden">
                {leaves.map((leave) => (
                  <div key={leave._id} className="rounded-2xl border border-[#EEECE5] bg-[#F8F7F2] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[#252521]">
                          {formatDate(leave.startDate)}
                        </p>
                        {leave.startDate !== leave.endDate && (
                          <p className="mt-1 text-xs text-[#85847C]">
                            to {formatDate(leave.endDate)}
                          </p>
                        )}
                      </div>

                      <StatusBadge status={leave.status} />
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-xs text-[#96948A]">Duration</p>
                        <p className="mt-1 font-medium text-[#55544C]">
                          {leave.duration === "half_day" ? "Half Day" : "Full Day"}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-[#96948A]">Leave days</p>
                        <p className="mt-1 font-medium text-[#55544C]">
                          {leave.days ?? "—"}
                        </p>
                      </div>
                    </div>

                    <p className="mt-3 text-sm text-[#85847C]">{leave.reason}</p>

                    {leave.status === "pending" && (
                      <button
                        onClick={() => cancelLeave(leave._id)}
                        disabled={actionId === leave._id}
                        className="mt-4 rounded-full bg-white px-4 py-2 text-xs font-medium text-[#B85C53] shadow-sm"
                      >
                        {actionId === leave._id ? "Cancelling..." : "Cancel request"}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Apply leave modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Apply for leave"
            className="my-auto w-full max-w-xl overflow-hidden rounded-[24px] border border-[#EEECE5] bg-white shadow-[0_30px_80px_rgba(16,24,40,0.3)]"
          >
            <div className="flex items-center justify-between px-6 py-5">
              <div>
                <h2 className="text-lg font-medium text-[#252521]">
                  Apply for leave
                </h2>
                <p className="mt-1 text-xs text-[#85847C]">
                  Fill in the details below to submit your request.
                </p>
              </div>

              <button
                onClick={closeForm}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F0EFE9] text-[#66655D] transition hover:bg-slate-200"
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 px-6 pb-6 pt-1">
              {error && (
                <div
                  role="alert"
                  className="rounded-2xl bg-[#FBEFEC] p-3 text-sm text-[#B85C53]"
                >
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm text-[#66655D]">
                    Start date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.startDate}
                    onChange={(e) => {
                      const value = e.target.value;

                      setForm((previous) => ({
                        ...previous,
                        startDate: value,
                        endDate:
                          previous.endDate && previous.endDate < value
                            ? value
                            : previous.endDate,
                      }));
                    }}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm text-[#66655D]">
                    End date
                  </label>
                  <input
                    type="date"
                    required
                    min={form.startDate || undefined}
                    value={form.endDate}
                    onChange={(e) => updateForm("endDate", e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm text-[#66655D]">
                  Leave duration
                </label>

                <div className="grid grid-cols-2 gap-2 rounded-full bg-[#F0EFE9] p-1">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((previous) => ({
                        ...previous,
                        duration: "full_day",
                        halfDayPeriod: "",
                      }))
                    }
                    aria-pressed={form.duration === "full_day"}
                    className={`rounded-full py-2.5 text-sm font-medium transition ${
                      form.duration === "full_day"
                        ? "bg-slate-900 text-white shadow"
                        : "text-[#66655D] hover:text-[#252521]"
                    }`}
                  >
                    Full day
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setForm((previous) => ({
                        ...previous,
                        duration: "half_day",
                        endDate: previous.startDate,
                      }))
                    }
                    aria-pressed={form.duration === "half_day"}
                    className={`rounded-full py-2.5 text-sm font-medium transition ${
                      form.duration === "half_day"
                        ? "bg-slate-900 text-white shadow"
                        : "text-[#66655D] hover:text-[#252521]"
                    }`}
                  >
                    Half day
                  </button>
                </div>
              </div>

              {form.duration === "half_day" && (
                <div>
                  <label className="mb-1.5 block text-sm text-[#66655D]">
                    Half-day period
                  </label>
                  <select
                    required
                    value={form.halfDayPeriod}
                    onChange={(e) => updateForm("halfDayPeriod", e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Select period</option>
                    <option value="first_half">First Half</option>
                    <option value="second_half">Second Half</option>
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm text-[#66655D]">
                  Reason for leave
                </label>
                <textarea
                  required
                  minLength={5}
                  maxLength={1000}
                  rows={4}
                  value={form.reason}
                  onChange={(e) => updateForm("reason", e.target.value)}
                  placeholder="Write your reason for leave..."
                  className="w-full resize-none rounded-xl border border-transparent bg-[#F0EFE9] px-3.5 py-3 text-sm text-[#252521] placeholder:text-[#96948A] outline-none transition focus:border-[#B8C78D] focus:bg-white focus:ring-4 focus:ring-[#E6EDCF]"
                />
              </div>

              <div className="flex items-center gap-2 rounded-2xl bg-[#E5F1E9] p-3.5 text-xs text-[#393830]">
                <FileText size={16} />
                Available balance: {available} days
              </div>

              <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-full bg-[#F0EFE9] px-5 py-2.5 text-sm font-medium text-[#55544C] transition hover:bg-slate-200"
                >
                  Cancel
                </button>

                <button type="submit" disabled={submitting} className={pillDark}>
                  {submitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Send size={15} />
                      Submit application
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* Circular usage ring */
function Ring({ value }) {
  const r = 58;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(Math.max(value, 0), 100) / 100) * c;

  return (
    <div className="relative mx-auto h-[150px] w-[150px] shrink-0">
      <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="70" cy="70" r={r} fill="none" stroke="#EDEFF2" strokeWidth="10" />
        <circle
          cx="70"
          cy="70"
          r={r}
          fill="none"
          stroke="#B8C78D"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-medium tabular-nums tracking-tight text-[#252521]">
          {Math.round(value)}%
        </span>
        <span className="mt-0.5 text-xs text-[#85847C]">Used</span>
      </div>
    </div>
  );
}

function SummaryCard({ title, value, unit, subtitle, icon: Icon, tone = "white" }) {
  return (
    <div
      className={`rounded-[22px] border p-5 ${
        tone === "mint"
          ? "border-[#DCEBE1] bg-[#E8F2EB]"
          : tone === "lavender"
            ? "border-[#E8E0F1] bg-[#F0EAF7]"
            : tone === "peach"
              ? "border-[#F0E1D5] bg-[#F8EDE3]"
              : "border-[#E4EBD4] bg-[#EEF3DF]"
      }`}
    >
      <div className="flex items-start justify-between">
        <p className="text-sm text-[#66655D]">{title}</p>
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/70 text-[#55544C]">
          <Icon size={17} />
        </div>
      </div>

      <p className="mt-4 text-4xl font-medium tabular-nums tracking-tight text-[#252521]">
        {value}
        <span className="ml-1.5 text-sm font-normal text-[#85847C]">{unit}</span>
      </p>
      <p className="mt-1.5 text-xs text-[#85847C]">{subtitle}</p>
    </div>
  );
}

function StatusBadge({ status }) {
  const config = statusConfig[status] || statusConfig.pending;
  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${config.className}`}
    >
      <Icon size={12} />
      {config.label}
    </span>
  );
}