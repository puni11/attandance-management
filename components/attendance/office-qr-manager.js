
"use client";

import { useEffect, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  QrCode,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

export default function OfficeQrManager() {
  const [qr, setQr] = useState(null);
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function fetchStatus() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/attendance/qr", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to fetch QR status.");
      }

      setStatus(data.qr);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchStatus();
  }, []);

  async function generateQr() {
    const confirmed = window.confirm(
      qr
        ? "Regenerating the QR will invalidate the previous code. Continue?"
        : "Generate a new office QR code?"
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/attendance/qr", {
        method: "POST",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to generate QR.");
      }

      setQr(data.qr.token);
      setStatus({
        configured: true,
        active: true,
        createdAt: data.qr.createdAt,
      });

      setSuccess(
        "QR generated. Save or print it now. The token will not be shown again."
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function deactivateQr() {
    if (
      !window.confirm(
        "Deactivate the current office QR? Employees will no longer be able to use it."
      )
    ) {
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/attendance/qr", {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to deactivate QR.");
      }

      setQr(null);
      setStatus((current) => ({
        ...current,
        active: false,
      }));

      setSuccess("Office QR deactivated successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function downloadQr() {
    const canvas = document.getElementById("office-attendance-qr");

    if (!canvas) return;

    const link = document.createElement("a");
    link.download = "office-attendance-qr.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Office QR Management
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Generate and manage the static QR code used for office attendance.
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          <CheckCircle2 size={18} />
          {success}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
              <QrCode size={24} />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900">
                Static Office QR
              </h2>
              <p className="text-xs text-slate-500">
                Employee office check-in
              </p>
            </div>
          </div>

          {status?.active ? (
            <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
              Active
            </span>
          ) : (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              Inactive
            </span>
          )}
        </div>

        {loading ? (
          <div className="flex min-h-64 items-center justify-center">
            <Loader2 className="animate-spin text-indigo-600" />
          </div>
        ) : (
          <div className="mt-8 flex flex-col items-center">
            {qr && status?.active ? (
              <>
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <QRCodeCanvas
                    id="office-attendance-qr"
                    value={qr}
                    size={240}
                    level="H"
                    marginSize={3}
                  />
                </div>

                <p className="mt-4 text-center text-sm font-semibold text-slate-800">
                  Office Attendance QR Code
                </p>

                <p className="mt-1 max-w-md text-center text-xs text-slate-500">
                  Print this QR and place it at the office check-in location.
                  Keep it accessible only to authorized employees.
                </p>

                <button
                  onClick={downloadQr}
                  className="mt-5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Download QR Image
                </button>
              </>
            ) : (
              <div className="flex min-h-52 flex-col items-center justify-center text-center">
                <div className="rounded-2xl bg-slate-100 p-5 text-slate-400">
                  <QrCode size={38} />
                </div>
                <h3 className="mt-4 font-semibold text-slate-800">
                  No QR available
                </h3>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  Generate an office QR code to enable QR-based attendance.
                </p>
              </div>
            )}
          </div>
        )}

        <div className="mt-7 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row">
          <button
            onClick={generateQr}
            disabled={saving || loading}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 size={17} className="animate-spin" />
            ) : (
              <RefreshCw size={17} />
            )}
            {status?.configured ? "Regenerate QR" : "Generate QR"}
          </button>

          {status?.active && (
            <button
              onClick={deactivateQr}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
            >
              <Trash2 size={17} />
              Deactivate QR
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
        <div className="flex gap-2">
          <ShieldCheck size={19} className="shrink-0 text-amber-700" />
          <div>
            <h3 className="text-sm font-semibold text-amber-900">
              Security information
            </h3>
            <p className="mt-1 text-xs leading-5 text-amber-800">
              The QR contains a bearer token. Anyone who copies it can attempt
              to submit it, so keep it inside the office. Regenerating or
              deactivating it invalidates the previous QR immediately.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
