
"use client";

import { useEffect, useState } from "react";

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatType(value) {
  return {
    missed_check_in: "Missed Check-in",
    missed_check_out: "Missed Check-out",
    incorrect_timing: "Incorrect Timing",
  }[value] || value;
}

export default function CorrectionRecoveryClient() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadRequests() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        "/api/attendance/corrections/recovery",
        { cache: "no-store" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load requests.");
      }

      setRequests(data.requests || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, []);

  async function recover(id, action) {
    const confirmed = window.confirm(
      action === "finalize"
        ? "Confirm that the attendance timings are correct and finalize this request as approved?"
        : "Return this request to pending? Only do this if attendance was not changed."
    );

    if (!confirmed) return;

    try {
      setProcessingId(id);
      setError("");
      setMessage("");

      const response = await fetch(
        "/api/attendance/corrections/recovery",
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ id, action }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Recovery failed.");
      }

      setMessage(data.message);
      await loadRequests();
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessingId("");
    }
  }

  return (
    <div className="space-y-6 p-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Correction Recovery
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Review correction requests that were left in processing status.
          </p>
        </div>

        <button
          onClick={loadRequests}
          disabled={loading}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {message}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
          Loading recovery requests...
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-10 text-center">
          <h2 className="font-semibold text-gray-900">
            No requests need recovery
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            There are currently no correction requests in processing status.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((item) => (
            <div
              key={item._id}
              className="rounded-xl border border-gray-200 bg-white p-5"
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row">
                <div>
                  <h2 className="font-semibold text-gray-900">
                    {item.employeeName || "Employee"}
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    {item.employeeCode || "No employee code"} ·{" "}
                    {item.dateKey}
                  </p>
                  <p className="mt-1 text-sm text-gray-600">
                    {formatType(item.correctionType)}
                  </p>
                </div>

                <span className="h-fit rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                  Processing
                </span>
              </div>

              <div className="mt-4 grid gap-3 rounded-lg bg-gray-50 p-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs text-gray-500">Original check-in</p>
                  <p className="font-medium text-gray-900">
                    {item.original?.checkIn || "—"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">Requested check-in</p>
                  <p className="font-medium text-gray-900">
                    {item.requested?.checkIn || "—"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">Original check-out</p>
                  <p className="font-medium text-gray-900">
                    {item.original?.checkOut || "—"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">Requested check-out</p>
                  <p className="font-medium text-gray-900">
                    {item.requested?.checkOut || "—"}
                  </p>
                </div>
              </div>

              {item.reason && (
                <p className="mt-3 text-sm text-gray-600">
                  <span className="font-medium text-gray-800">Reason:</span>{" "}
                  {item.reason}
                </p>
              )}

              <p className="mt-2 text-xs text-gray-400">
                Processing since: {formatDate(item.processingAt)}
              </p>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  onClick={() => recover(item._id, "finalize")}
                  disabled={processingId === item._id}
                  className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 disabled:opacity-50"
                >
                  {processingId === item._id
                    ? "Processing..."
                    : "Finalize Approval"}
                </button>

                <button
                  onClick={() => recover(item._id, "release")}
                  disabled={processingId === item._id}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Return to Pending
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
