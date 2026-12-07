
"use client";

import { useEffect, useState } from "react";

const TYPE_OPTIONS = [
  { value: "missed_check_in", label: "Missed Check-in", description: "Forgot to mark your arrival" },
  { value: "missed_check_out", label: "Missed Check-out", description: "Forgot to mark your departure" },
  { value: "incorrect_timing", label: "Incorrect Check-in / Check-out", description: "Correct an incorrect attendance time" },
];

function formatDate(date) {
  if (!date) return "—";

  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatType(type) {
  return TYPE_OPTIONS.find((item) => item.value === type)?.label || type;
}

function getStatusClass(status) {
  if (status === "approved") return "bg-[#E5F0E7] text-[#477451]";
  if (status === "rejected") return "bg-[#F8E7E3] text-[#A65B4D]";
  return "bg-[#F8EEDB] text-[#9A7534]";
}

function Field({ label, hint, children }) {
  return (
    <div className="space-y-2">
      <label className="block text-[13px] font-semibold text-[#55554D]">
        {label}
      </label>
      {children}
      {hint && <p className="text-[11px] text-[#929087]">{hint}</p>}
    </div>
  );
}

const inputClass =
  "w-full rounded-2xl border border-[#E8E6DF] bg-[#FAF9F6] px-4 py-3.5 text-sm text-[#252521] outline-none transition placeholder:text-[#AAA89F] focus:border-[#A6A38F] focus:bg-white focus:ring-2 focus:ring-[#EAE8DF]";

export default function AttendanceCorrectionRequestClient({
  initialDate,
}) {
  const [form, setForm] = useState({
    dateKey: initialDate,
    correctionType: "missed_check_in",
    requestedCheckIn: "",
    requestedCheckOut: "",
    reason: "",
  });

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const needsCheckIn =
    form.correctionType === "missed_check_in" ||
    form.correctionType === "incorrect_timing";

  const needsCheckOut =
    form.correctionType === "missed_check_out" ||
    form.correctionType === "incorrect_timing";

  async function loadRequests() {
    try {
      setLoading(true);

      const response = await fetch(
        "/api/attendance/corrections?status=all&page=1&limit=100",
        { cache: "no-store" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load correction requests.");
      }

      const list = Array.isArray(data)
        ? data
        : data.requests || data.data || data.items || [];

      setRequests(list);
    } catch (err) {
      setError(err.message || "Unable to load requests.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, []);

  function updateField(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function changeType(value) {
    setForm((previous) => ({
      ...previous,
      correctionType: value,
      requestedCheckIn: "",
      requestedCheckOut: "",
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!form.dateKey) {
      setError("Please select the attendance date.");
      return;
    }

    if (needsCheckIn && !form.requestedCheckIn) {
      setError("Please enter the requested check-in time.");
      return;
    }

    if (needsCheckOut && !form.requestedCheckOut) {
      setError("Please enter the requested check-out time.");
      return;
    }

    if (form.reason.trim().length < 10) {
      setError("Please provide a reason of at least 10 characters.");
      return;
    }

    if (
      needsCheckIn &&
      needsCheckOut &&
      form.requestedCheckOut <= form.requestedCheckIn
    ) {
      setError("Check-out time must be later than check-in time.");
      return;
    }

    const payload = {
      dateKey: form.dateKey,
      correctionType: form.correctionType,
      requestedCheckIn: needsCheckIn ? form.requestedCheckIn : null,
      requestedCheckOut: needsCheckOut ? form.requestedCheckOut : null,
      reason: form.reason.trim(),
    };

    try {
      setSubmitting(true);

      const response = await fetch("/api/attendance/corrections", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || data.error || "Unable to submit correction request."
        );
      }

      setSuccess("Attendance correction request submitted successfully.");

      setForm({
        dateKey: initialDate,
        correctionType: "missed_check_in",
        requestedCheckIn: "",
        requestedCheckOut: "",
        reason: "",
      });

      await loadRequests();
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  const pendingCount = requests.filter(
    (item) => (item.status || "pending") === "pending"
  ).length;

  const approvedCount = requests.filter(
    (item) => item.status === "approved"
  ).length;

  const rejectedCount = requests.filter(
    (item) => item.status === "rejected"
  ).length;

  return (
    <div className="min-h-screen bg-[#F3F2EE] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-6">

        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#96948A]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#9DA78A]" />
              Attendance Management
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#252521] sm:text-3xl">
              Attendance Correction
            </h1>

            <p className="mt-1.5 max-w-xl text-sm text-[#85847C]">
              Request changes when your attendance is missing or your recorded
              timings are incorrect.
            </p>
          </div>

          <button
            type="button"
            onClick={loadRequests}
            disabled={loading}
            className="flex w-fit items-center gap-2 rounded-full border border-[#E4E1D8] bg-[#FAF9F6] px-5 py-2.5 text-sm font-semibold text-[#55554D] transition hover:bg-white disabled:opacity-50"
          >
            <span className={loading ? "animate-spin" : ""}>↻</span>
            Refresh requests
          </button>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-[22px] border border-[#E9E6DC] bg-[#FAF9F6] p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-[#85847C]">Pending</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F8EEDB] text-[#9A7534]">
                ◷
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums text-[#252521]">
              {loading ? "—" : pendingCount}
            </p>
            <p className="mt-1 text-xs text-[#96948A]">Awaiting review</p>
          </div>

          <div className="rounded-[22px] border border-[#E9E6DC] bg-[#EAF0E8] p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-[#647663]">Approved</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/70 text-[#64806A]">
                ✓
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums text-[#354B39]">
              {loading ? "—" : approvedCount}
            </p>
            <p className="mt-1 text-xs text-[#718271]">Successfully approved</p>
          </div>

          <div className="rounded-[22px] border border-[#E9E6DC] bg-[#F5EAE5] p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-[#96746A]">Rejected</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/70 text-[#A66B5D]">
                ×
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums text-[#754D43]">
              {loading ? "—" : rejectedCount}
            </p>
            <p className="mt-1 text-xs text-[#A1847B]">Requests not approved</p>
          </div>
        </div>

        {/* Main form */}
        <div className="overflow-hidden rounded-[26px] border border-[#E8E5DC] bg-[#FAF9F6] shadow-[0_4px_20px_rgba(40,38,30,0.025)]">
          <div className="border-b border-[#EBE8E0] px-5 py-5 sm:px-7">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EAECE3] text-xl text-[#65735C]">
                ◷
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#252521]">
                  Submit a correction request
                </h2>
                <p className="mt-1 text-sm text-[#85847C]">
                  Provide the correct attendance details for the selected date.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6 p-5 sm:p-7">

            {/* Alerts */}
            {error && (
              <div className="flex items-start gap-3 rounded-2xl border border-[#EED4CD] bg-[#FBEEEA] px-4 py-3.5 text-sm text-[#A45143]">
                <span className="font-bold">!</span>
                <p>{error}</p>
              </div>
            )}

            {success && (
              <div className="flex items-start gap-3 rounded-2xl border border-[#D8E5D7] bg-[#EDF4EB] px-4 py-3.5 text-sm text-[#527455]">
                <span className="font-bold">✓</span>
                <p>{success}</p>
              </div>
            )}

            {/* Date and type */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <Field label="Attendance date">
                <input
                  type="date"
                  value={form.dateKey}
                  max={initialDate}
                  onChange={(event) =>
                    updateField("dateKey", event.target.value)
                  }
                  required
                  className={inputClass}
                />
              </Field>

              <Field label="Correction type">
                <select
                  value={form.correctionType}
                  onChange={(event) => changeType(event.target.value)}
                  className={inputClass}
                >
                  {TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            {/* Correction type selection */}
            <div>
              <p className="mb-3 text-[13px] font-semibold text-[#55554D]">
                What needs to be corrected?
              </p>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {TYPE_OPTIONS.map((option, index) => {
                  const selected = form.correctionType === option.value;

                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => changeType(option.value)}
                      className={`rounded-2xl border p-4 text-left transition ${
                        selected
                          ? "border-[#A5AA91] bg-[#EEF0E7] ring-2 ring-[#E2E6D9]"
                          : "border-[#EAE7DF] bg-white hover:border-[#C9C7BA]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#96948A]">
                          0{index + 1}
                        </span>
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border text-[11px] ${
                            selected
                              ? "border-[#77836B] bg-[#77836B] text-white"
                              : "border-[#D8D6CE] text-transparent"
                          }`}
                        >
                          ✓
                        </span>
                      </div>

                      <p className="mt-3 text-sm font-bold text-[#34342E]">
                        {option.label}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-[#85847C]">
                        {option.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Requested timings */}
            <div className="rounded-[22px] border border-[#E9E6DC] bg-[#F3F2EE] p-4 sm:p-5">
              <div className="mb-4">
                <h3 className="text-sm font-bold text-[#35352F]">
                  Correct attendance timing
                </h3>
                <p className="mt-1 text-xs text-[#85847C]">
                  Enter the actual time you want recorded.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {needsCheckIn && (
                  <Field label="Requested check-in time">
                    <div className="relative">
                      <input
                        type="time"
                        value={form.requestedCheckIn}
                        onChange={(event) =>
                          updateField("requestedCheckIn", event.target.value)
                        }
                        required
                        className={inputClass}
                      />
                    </div>
                  </Field>
                )}

                {needsCheckOut && (
                  <Field label="Requested check-out time">
                    <input
                      type="time"
                      value={form.requestedCheckOut}
                      onChange={(event) =>
                        updateField("requestedCheckOut", event.target.value)
                      }
                      required
                      className={inputClass}
                    />
                  </Field>
                )}
              </div>
            </div>

            {/* Reason */}
            <Field
              label="Reason for correction"
              hint={`${form.reason.length}/1000 characters · Minimum 10 characters`}
            >
              <textarea
                value={form.reason}
                onChange={(event) =>
                  updateField("reason", event.target.value)
                }
                rows={4}
                minLength={10}
                maxLength={1000}
                required
                placeholder="Explain why your attendance needs to be corrected..."
                className={`${inputClass} resize-y`}
              />
            </Field>

            {/* Footer */}
            <div className="flex flex-col-reverse gap-3 border-t border-[#EBE8E0] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-[#929087]">
                Your request will be sent to the authorized reviewer.
              </p>

              <button
                type="submit"
                disabled={submitting}
                className="flex items-center justify-center gap-2 rounded-full bg-[#292A25] px-7 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#45463E] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Submit Request"}
                {!submitting && <span>→</span>}
              </button>
            </div>
          </form>
        </div>

        {/* Recent requests */}
        <div className="overflow-hidden rounded-[26px] border border-[#E8E5DC] bg-[#FAF9F6]">
          <div className="flex flex-col justify-between gap-3 border-b border-[#EBE8E0] px-5 py-5 sm:flex-row sm:items-center sm:px-7">
            <div>
              <h2 className="text-lg font-bold text-[#252521]">
                Recent correction requests
              </h2>
              <p className="mt-1 text-sm text-[#85847C]">
                Track the status of your submitted attendance corrections.
              </p>
            </div>

            <span className="w-fit rounded-full bg-[#EFEEE8] px-3 py-1.5 text-xs font-semibold text-[#77766D]">
              {requests.length} requests
            </span>
          </div>

          <div className="p-4 sm:p-6">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-12">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#D8D6CC] border-t-[#777D69]" />
                <p className="mt-3 text-sm text-[#85847C]">
                  Loading your requests...
                </p>
              </div>
            ) : requests.length === 0 ? (
              <div className="rounded-[22px] border border-dashed border-[#DCD9CF] bg-[#F5F4EF] px-5 py-12 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAECE3] text-2xl text-[#77836B]">
                  ◷
                </div>
                <h3 className="mt-4 font-bold text-[#35352F]">
                  No correction requests yet
                </h3>
                <p className="mx-auto mt-1 max-w-sm text-sm text-[#85847C]">
                  Once you submit an attendance correction, it will appear here
                  along with its review status.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {requests.map((request) => (
                  <div
                    key={request._id || request.id}
                    className="rounded-[20px] border border-[#EAE7DF] bg-white p-4 transition hover:border-[#D7D4C9] sm:p-5"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-[#30302A]">
                            {formatType(request.correctionType)}
                          </h3>

                          <span
                            className={`rounded-full px-3 py-1 text-[10px] font-bold capitalize ${getStatusClass(
                              request.status
                            )}`}
                          >
                            {request.status || "pending"}
                          </span>
                        </div>

                        <p className="mt-2 text-xs font-medium text-[#85847C]">
                          Attendance date: {formatDate(request.dateKey)}
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#F3F2EE] px-3 py-2 text-xs font-semibold text-[#68675F]">
                        {request.createdAt
                          ? new Date(request.createdAt).toLocaleDateString(
                              "en-IN",
                              {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              }
                            )
                          : "Correction request"}
                      </div>
                    </div>

                    <div className="mt-4 rounded-2xl bg-[#F7F6F2] p-4">
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#96948A]">
                        Reason submitted
                      </p>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#55554D]">
                        {request.reason || "No reason provided"}
                      </p>
                    </div>

                    {request.reviewRemarks && (
                      <div className="mt-3 rounded-2xl border border-[#EAE7DF] px-4 py-3">
                        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#96948A]">
                          Reviewer remarks
                        </p>
                        <p className="mt-1.5 text-sm leading-5 text-[#55554D]">
                          {request.reviewRemarks}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
