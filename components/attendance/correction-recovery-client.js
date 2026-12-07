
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

function TimeCard({ label, value, variant = "default" }) {
  const styles = {
    default: "bg-[#F5F4EF] border-[#EBE8DF]",
    requested: "bg-[#EAEFE6] border-[#DDE5D8]",
  };

  return (
    <div className={`rounded-2xl border p-4 ${styles[variant]}`}>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#929087]">
        {label}
      </p>
      <p className="mt-2 text-lg font-bold tabular-nums text-[#30302A]">
        {value || "—"}
      </p>
    </div>
  );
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

  const pendingCount = requests.length;

  return (
    <div className="min-h-screen bg-[#F3F2EE] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-6">

        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#96948A]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#B18B4C]" />
              Attendance Management
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#252521] sm:text-3xl">
              Correction Recovery
            </h1>

            <p className="mt-1.5 max-w-xl text-sm text-[#85847C]">
              Review and recover attendance correction requests that were left
              in processing status.
            </p>
          </div>

          <button
            type="button"
            onClick={loadRequests}
            disabled={loading}
            className="flex w-fit items-center gap-2 rounded-full border border-[#E4E1D8] bg-[#FAF9F6] px-5 py-2.5 text-sm font-semibold text-[#55554D] transition hover:bg-white disabled:opacity-50"
          >
            <span className={loading ? "animate-spin" : ""}>↻</span>
            Refresh
          </button>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-[22px] border border-[#E9E6DC] bg-[#FAF9F6] p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-[#85847C]">
                Needs Recovery
              </p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F8EEDB] text-lg text-[#9A7534]">
                ◷
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums text-[#252521]">
              {loading ? "—" : pendingCount}
            </p>
            <p className="mt-1 text-xs text-[#96948A]">
              Requests requiring attention
            </p>
          </div>

          <div className="rounded-[22px] border border-[#E9E6DC] bg-[#EAEFE6] p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-[#647663]">
                Available Action
              </p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/70 text-[#64806A]">
                ✓
              </span>
            </div>
            <p className="mt-3 text-xl font-bold text-[#354B39]">
              Finalize
            </p>
            <p className="mt-1 text-xs text-[#718271]">
              Complete verified attendance changes
            </p>
          </div>

          <div className="rounded-[22px] border border-[#E9E6DC] bg-[#F5EAE5] p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-[#96746A]">
                Alternative Action
              </p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/70 text-[#A66B5D]">
                ↶
              </span>
            </div>
            <p className="mt-3 text-xl font-bold text-[#754D43]">
              Return to Pending
            </p>
            <p className="mt-1 text-xs text-[#A1847B]">
              Reopen requests that were not changed
            </p>
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <div className="flex items-start gap-3 rounded-2xl border border-[#EED4CD] bg-[#FBEEEA] px-4 py-3.5 text-sm text-[#A45143]">
            <span className="font-bold">!</span>
            <p>{error}</p>
          </div>
        )}

        {message && (
          <div className="flex items-start gap-3 rounded-2xl border border-[#D8E5D7] bg-[#EDF4EB] px-4 py-3.5 text-sm text-[#527455]">
            <span className="font-bold">✓</span>
            <p>{message}</p>
          </div>
        )}

        {/* Requests */}
        <div className="overflow-hidden rounded-[26px] border border-[#E8E5DC] bg-[#FAF9F6]">
          <div className="flex flex-col justify-between gap-3 border-b border-[#EBE8E0] px-5 py-5 sm:flex-row sm:items-center sm:px-7">
            <div>
              <h2 className="text-lg font-bold text-[#252521]">
                Processing Requests
              </h2>
              <p className="mt-1 text-sm text-[#85847C]">
                Verify attendance timings before taking recovery action.
              </p>
            </div>

            <span className="w-fit rounded-full bg-[#F8EEDB] px-3 py-1.5 text-xs font-bold text-[#9A7534]">
              {requests.length} awaiting recovery
            </span>
          </div>

          <div className="p-4 sm:p-6">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-14">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#D8D6CC] border-t-[#777D69]" />
                <p className="mt-3 text-sm text-[#85847C]">
                  Loading recovery requests...
                </p>
              </div>
            ) : requests.length === 0 ? (
              <div className="rounded-[22px] border border-dashed border-[#DCD9CF] bg-[#F5F4EF] px-5 py-14 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAECE3] text-2xl text-[#77836B]">
                  ✓
                </div>

                <h3 className="mt-4 font-bold text-[#35352F]">
                  No requests need recovery
                </h3>

                <p className="mx-auto mt-1 max-w-sm text-sm text-[#85847C]">
                  All correction requests are clear. There are currently no
                  requests in processing status.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {requests.map((item) => {
                  const isProcessing = processingId === item._id;

                  return (
                    <div
                      key={item._id}
                      className="overflow-hidden rounded-[22px] border border-[#EAE7DF] bg-white transition hover:border-[#D7D4C9]"
                    >
                      {/* Employee header */}
                      <div className="flex flex-col justify-between gap-3 border-b border-[#F0EEE8] p-4 sm:flex-row sm:items-center sm:p-5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EAECE3] text-sm font-bold text-[#65735C]">
                            {(item.employeeName || "E")
                              .charAt(0)
                              .toUpperCase()}
                          </div>

                          <div className="min-w-0">
                            <h3 className="font-bold text-[#30302A]">
                              {item.employeeName || "Employee"}
                            </h3>
                            <p className="mt-1 text-xs text-[#85847C]">
                              {item.employeeCode || "No employee code"} 
                              <span className="mx-2">·</span>
                              {item.dateKey || "—"}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-[#F0EEE8] px-3 py-1.5 text-xs font-semibold text-[#68675F]">
                            {formatType(item.correctionType)}
                          </span>

                          <span className="rounded-full bg-[#F8EEDB] px-3 py-1.5 text-xs font-bold text-[#9A7534]">
                            ● Processing
                          </span>
                        </div>
                      </div>

                      {/* Timing comparison */}
                      <div className="p-4 sm:p-5">
                        <div className="mb-3 flex items-center justify-between">
                          <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-[#85847C]">
                            Attendance comparison
                          </h4>
                          <span className="text-[10px] font-medium text-[#A09E94]">
                            Original vs Requested
                          </span>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <TimeCard
                            label="Original check-in"
                            value={item.original?.checkIn}
                          />

                          <TimeCard
                            label="Requested check-in"
                            value={item.requested?.checkIn}
                            variant="requested"
                          />

                          <TimeCard
                            label="Original check-out"
                            value={item.original?.checkOut}
                          />

                          <TimeCard
                            label="Requested check-out"
                            value={item.requested?.checkOut}
                            variant="requested"
                          />
                        </div>

                        {/* Reason */}
                        {item.reason && (
                          <div className="mt-4 rounded-2xl bg-[#F7F6F2] p-4">
                            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#96948A]">
                              Employee reason
                            </p>
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#55554D]">
                              {item.reason}
                            </p>
                          </div>
                        )}

                        {/* Processing time */}
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs text-[#929087]">
                            <span className="font-semibold text-[#68675F]">
                              Processing since:
                            </span>{" "}
                            {formatDate(item.processingAt)}
                          </p>
                        </div>

                        {/* Actions */}
                        <div className="mt-5 flex flex-col gap-3 border-t border-[#EBE8E0] pt-5 sm:flex-row sm:justify-end">
                          <button
                            type="button"
                            onClick={() => recover(item._id, "release")}
                            disabled={isProcessing}
                            className="flex items-center justify-center gap-2 rounded-full border border-[#E1DED5] bg-[#FAF9F6] px-5 py-3 text-sm font-semibold text-[#55554D] transition hover:bg-[#F0EEE8] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {isProcessing ? "Processing..." : "↶ Return to Pending"}
                          </button>

                          <button
                            type="button"
                            onClick={() => recover(item._id, "finalize")}
                            disabled={isProcessing}
                            className="flex items-center justify-center gap-2 rounded-full bg-[#292A25] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#45463E] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {isProcessing ? "Processing..." : "✓ Finalize Approval"}
                          </button>
                        </div>

                        <p className="mt-3 text-center text-[11px] text-[#A09E94] sm:text-right">
                          Verify the attendance timings before finalizing.
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
