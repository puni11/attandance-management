"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  MapPin,
  LogIn,
  LogOut,
  Clock,
  CheckCircle2,
  Loader2,
  Monitor,
  Building2,
  RefreshCw,
  History,
  Timer,
  HomeIcon,
} from "lucide-react";
import { toast } from "sonner";

function formatMinutes(value) {
  const minutes = Number(value || 0);
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export default function AttendanceClient() {
  const [mode, setMode] = useState("office");
  const [attendance, setAttendance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [locationStatus, setLocationStatus] = useState("");
  const [now, setNow] = useState(null);

  // Live clock (set after mount to avoid hydration mismatch)
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);

  const loadAttendance = useCallback(async () => {
    try {
      setLoading(true);

      const response = await fetch("/api/attendance/check-in", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load attendance.");
      }

      setAttendance(data.attendance || null);

      if (data.attendance?.attendanceType) {
        setMode(data.attendance.attendanceType);
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const getLocation = () =>
    new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Location is not supported by this browser."));
        return;
      }

      setLocationStatus("Getting your current location...");

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        },
        (error) => {
          if (error.code === error.PERMISSION_DENIED) {
            reject(new Error("Please allow location permission to continue."));
          } else if (error.code === error.TIMEOUT) {
            reject(new Error("Location request timed out. Please try again."));
          } else {
            reject(new Error("Unable to get your location."));
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 20000,
          maximumAge: 0,
        }
      );
    });

  const submitAttendance = async (action) => {
    try {
      setSubmitting(true);

      const location = await getLocation();

      setLocationStatus("Verifying location...");

      const endpoint =
        action === "check-in"
          ? "/api/attendance/check-in"
          : "/api/attendance/check-out";

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          mode,
          ...location,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Attendance request failed.");
      }

      toast.success(data.message);
      await loadAttendance();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSubmitting(false);
      setLocationStatus("");
    }
  };

  const checkedIn = Boolean(attendance);
  const checkedOut = Boolean(attendance?.checkOut?.timestamp);

  const activeMode = attendance?.attendanceType || mode;

  const canCheckIn = !checkedIn;
  const canCheckOut = checkedIn && !checkedOut;

  const requiredMinutes = attendance?.requiredWorkingMinutes;
  const workedMinutes = attendance?.workedMinutes || 0;

  const progress =
    requiredMinutes > 0
      ? Math.min(100, Math.round((workedMinutes / requiredMinutes) * 100))
      : null;

  const clockText = now
    ? now.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    : "--:--";

  const dateText = now
    ? now.toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  const status = checkedOut
    ? { label: "Day completed", style: "bg-green-100 text-green-800" }
    : checkedIn
      ? { label: "Checked in", style: "bg-violet-100 text-violet-800" }
      : { label: "Not checked in", style: "bg-gray-100 text-gray-700" };

  const buttonLabel = submitting
    ? "Please wait..."
    : canCheckIn
      ? mode === "office"
        ? "Office check in"
        : "Web in"
      : mode === "office"
        ? "Office check out"
        : "Web out";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Attendance</h1>
          <p className="mt-1 text-sm text-gray-500">
            {dateText || "Mark your attendance for today."}
          </p>
        </div>

        <Link
          href="/dashboard/attendance/history"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-800 transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2"
        >
          <History size={17} />
          See attendance history
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Action panel */}
        <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-7 lg:col-span-3">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-gray-500">Current time</p>
              <p className="mt-1 text-3xl sm:text-5xl font-semibold tracking-tight text-gray-900 tabular-nums">
                {clockText}
              </p>
            </div>

            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${status.style}`}
            >
              {status.label}
            </span>
          </div>

          {/* Mode toggle */}
          <div
            role="radiogroup"
            aria-label="Attendance mode"
            className="mt-7 grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1"
          >
            {[
              { value: "office", label: "Office", icon: Building2 },
              { value: "web", label: "WFH", icon: HomeIcon },
            ].map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={mode === value}
                disabled={checkedIn || submitting}
                onClick={() => setMode(value)}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:cursor-not-allowed disabled:opacity-60 ${
                  mode === value
                    ? "bg-white text-violet-700 shadow-sm"
                    : "text-gray-500 hover:text-gray-900"
                }`}
              >
                <Icon size={17} />
                {label}
              </button>
            ))}
          </div>

          {/* Location note */}
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 text-blue-900">
            <MapPin size={18} className="mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold">
                {mode === "office"
                  ? "Office location check"
                  : "Current location is recorded"}
              </p>
              <p className="mt-1 text-xs leading-5 text-blue-800">
                {mode === "office"
                  ? "You must be within 100 metres of the registered office to check in and check out."
                  : "Your GPS location is saved with your attendance. No home location or radius limit applies."}
              </p>
            </div>
          </div>

          {/* Action */}
          <div className="mt-6">
            {loading ? (
              <div className="flex justify-center py-6">
                <Loader2 className="animate-spin text-violet-600" />
              </div>
            ) : checkedOut ? (
              <div className="flex items-center gap-4 rounded-xl border border-green-200 bg-green-50 p-5">
                <CheckCircle2 size={34} className="shrink-0 text-green-600" />
                <div>
                  <p className="font-semibold text-green-900">
                    You're done for today
                  </p>
                  <p className="mt-0.5 text-sm text-green-800">
                    Checked out at {attendance?.checkOut?.time || "--:--"}.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={submitting || (!canCheckIn && !canCheckOut)}
                  onClick={() =>
                    submitAttendance(canCheckIn ? "check-in" : "check-out")
                  }
                  className={`flex w-full items-center justify-center gap-3 rounded-xl px-6 py-4 text-base font-bold text-white shadow-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                    canCheckIn
                      ? "bg-violet-700 hover:bg-violet-800 focus-visible:ring-violet-500"
                      : "bg-gray-900 hover:bg-black focus-visible:ring-gray-700"
                  }`}
                >
                  {submitting ? (
                    <Loader2 size={21} className="animate-spin" />
                  ) : canCheckIn ? (
                    <LogIn size={21} />
                  ) : (
                    <LogOut size={21} />
                  )}
                  {buttonLabel}
                </button>

                {locationStatus && (
                  <p
                    role="status"
                    className="text-center text-sm text-gray-500"
                  >
                    {locationStatus}
                  </p>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={loadAttendance}
            disabled={loading || submitting}
            className="mt-5 flex w-full items-center justify-center gap-2 text-sm text-gray-500 transition hover:text-gray-900 disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </section>

        {/* Today summary */}
        <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-7 lg:col-span-2">
          <h2 className="text-lg font-semibold text-gray-900">Today</h2>

          <dl className="mt-5 divide-y divide-gray-100">
            <div className="flex items-center justify-between py-3">
              <dt className="flex items-center gap-2.5 text-sm text-gray-500">
                <LogIn size={17} />
                Check in
              </dt>
              <dd className="text-lg font-semibold text-gray-900 tabular-nums">
                {attendance?.checkIn?.time || "--:--"}
              </dd>
            </div>

            <div className="flex items-center justify-between py-3">
              <dt className="flex items-center gap-2.5 text-sm text-gray-500">
                <LogOut size={17} />
                Check out
              </dt>
              <dd className="text-lg font-semibold text-gray-900 tabular-nums">
                {attendance?.checkOut?.time || "--:--"}
              </dd>
            </div>

            <div className="flex items-center justify-between py-3">
              <dt className="flex items-center gap-2.5 text-sm text-gray-500">
                <Clock size={17} />
                Worked
              </dt>
              <dd className="text-lg font-semibold text-gray-900 tabular-nums">
                {formatMinutes(workedMinutes)}
              </dd>
            </div>
          </dl>

          {/* Progress toward required time */}
          <div className="mt-4 rounded-xl bg-gray-50 p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-gray-600">
                <Timer size={16} />
                Required time
              </span>
              <span className="font-semibold text-gray-900">
                {requiredMinutes != null
                  ? formatMinutes(requiredMinutes)
                  : "Starts at check in"}
              </span>
            </div>

            {progress != null && (
              <>
                <div
                  className="mt-3 h-2 overflow-hidden rounded-full bg-gray-200"
                  role="progressbar"
                  aria-valuenow={progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Working time completed"
                >
                  <div
                    className={`h-full rounded-full transition-all ${
                      progress >= 100 ? "bg-green-500" : "bg-violet-600"
                    }`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-gray-500">
                  {progress >= 100
                    ? "Required working time completed."
                    : `${progress}% of required time completed.`}
                </p>
              </>
            )}
          </div>
        </section>
      </div>

      {/* Details */}
      {attendance && (
        <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
          <h3 className="text-lg font-semibold text-gray-900">
            Today's attendance details
          </h3>

          <div className="mt-5 grid gap-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-gray-500">Mode</p>
              <p className="mt-1 font-medium capitalize text-gray-900">
                {activeMode === "office" ? "Office" : "Web"}
              </p>
            </div>

            <div>
              <p className="text-gray-500">Status</p>
              <p className="mt-1 font-medium capitalize text-gray-900">
                {String(attendance.status || "").replaceAll("_", " ") || "-"}
              </p>
            </div>

            <div>
              <p className="text-gray-500">Check-in location</p>
              <p className="mt-1 font-medium text-gray-900 tabular-nums">
                {attendance.checkIn?.latitude != null
                  ? `${attendance.checkIn.latitude.toFixed(5)}, ${attendance.checkIn.longitude.toFixed(5)}`
                  : "Not available"}
              </p>
            </div>

            {attendance.checkOut?.latitude != null && (
              <div>
                <p className="text-gray-500">Check-out location</p>
                <p className="mt-1 font-medium text-gray-900 tabular-nums">
                  {attendance.checkOut.latitude.toFixed(5)},{" "}
                  {attendance.checkOut.longitude.toFixed(5)}
                </p>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}