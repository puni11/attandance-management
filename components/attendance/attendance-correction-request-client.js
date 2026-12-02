
"use client";

import { useEffect, useState } from "react";

const TYPE_OPTIONS = [
  { value: "missed_check_in", label: "Missed Check-in" },
  { value: "missed_check_out", label: "Missed Check-out" },
  { value: "incorrect_timing", label: "Incorrect Check-in / Check-out" },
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
  if (status === "approved") return "bg-green-50 text-green-700";
  if (status === "rejected") return "bg-red-50 text-red-700";
  return "bg-amber-50 text-amber-700";
}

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

  return (
    <div className="space-y-6 p-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Attendance Correction
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Submit a request if your attendance timing is missing or incorrect.
        </p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-gray-900">
          Submit a correction request
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Your request will be sent to the authorized reviewer.
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mt-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Attendance Date
              </label>
              <input
                type="date"
                value={form.dateKey}
                max={initialDate}
                onChange={(event) =>
                  updateField("dateKey", event.target.value)
                }
                required
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-gray-900"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Correction Type
              </label>
              <select
                value={form.correctionType}
                onChange={(event) => changeType(event.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-gray-900"
              >
                {TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {needsCheckIn && (
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Requested Check-in Time
                </label>
                <input
                  type="time"
                  value={form.requestedCheckIn}
                  onChange={(event) =>
                    updateField("requestedCheckIn", event.target.value)
                  }
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-gray-900"
                />
              </div>
            )}

            {needsCheckOut && (
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Requested Check-out Time
                </label>
                <input
                  type="time"
                  value={form.requestedCheckOut}
                  onChange={(event) =>
                    updateField("requestedCheckOut", event.target.value)
                  }
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-gray-900"
                />
              </div>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Reason for Correction
            </label>
            <textarea
              value={form.reason}
              onChange={(event) => updateField("reason", event.target.value)}
              rows={4}
              minLength={10}
              maxLength={1000}
              required
              placeholder="Explain why your attendance needs to be corrected..."
              className="w-full resize-y rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-gray-900"
            />
            <p className="mt-1 text-xs text-gray-400">
              Minimum 10 characters, maximum 1000 characters.
            </p>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Request"}
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-4">
          <h2 className="font-semibold text-gray-900">
            Recent Correction Requests
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Check the review status of submitted requests.
          </p>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-gray-500">
            Loading requests...
          </div>
        ) : requests.length === 0 ? (
          <div className="p-8 text-center">
            <p className="font-medium text-gray-800">
              No correction requests yet
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Your submitted requests will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {requests.map((request) => (
              <div
                key={request._id || request.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium text-gray-900">
                    {formatType(request.correctionType)}
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    Date: {formatDate(request.dateKey)}
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    {request.reason}
                  </p>
                  {request.reviewRemarks && (
                    <p className="mt-1 text-sm text-gray-600">
                      Reviewer remarks: {request.reviewRemarks}
                    </p>
                  )}
                </div>

                <span
                  className={`w-fit rounded-full px-3 py-1 text-xs font-semibold capitalize ${getStatusClass(
                    request.status
                  )}`}
                >
                  {request.status || "pending"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
