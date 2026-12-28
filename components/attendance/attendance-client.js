"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  MapPin,
  LogIn,
  LogOut,
  Clock,
  CheckCircle2,
  Loader2,
  Building2,
  RefreshCw,
  History,
  Timer,
  HomeIcon,
} from "lucide-react";
import { toast } from "sonner";

/* ------------------------------------------------------------------ */
/* Design tokens (shared with the dashboard)                           */
/* ------------------------------------------------------------------ */

const INK = "text-[#1C1C1E]";
const MUTED = "text-[#85857d]";

const TONES = {
  sage: "linear-gradient(160deg,#EBF1DD 0%,#DDE8C9 100%)",
  sky: "linear-gradient(160deg,#E6EDFB 0%,#D6E2F7 100%)",
  cream: "#F7EFD6",
  lavender: "#E9E2F5",
  peach: "#FAE7DB",
  mint: "#DFF1E8",
  white: "#FFFFFF",
};

const MODES = [
  { value: "office", label: "Office", icon: Building2 },
  { value: "web", label: "WFH", icon: HomeIcon },
];

function formatMinutes(value) {
  const minutes = Number(value || 0);
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

function Dot({ color, children }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-[#55554f]">
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />
      {children}
    </span>
  );
}

function Card({ tone = "white", className = "", children }) {
  return (
    <section className={`h-full rounded-[28px] p-5 sm:p-7 ${className}`} style={{ background: TONES[tone] }}>
      {children}
    </section>
  );
}

function Tile({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl bg-white/70 p-3.5">
      <Icon size={16} className="text-[#6f6f68]" />
      <p className={`mt-2.5 text-lg font-medium tabular-nums ${INK}`}>{value}</p>
      <p className="text-[11px] text-[#85857d]">{label}</p>
    </div>
  );
}

function ConfirmModal({ open, title, message, warning, confirmLabel, onConfirm, onCancel }) {
  const ref = useRef(null);

  // showModal() gives focus trapping, Escape to close and a backdrop
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onCancel}
      onClick={(e) => e.target === e.currentTarget && onCancel()}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-[28px] bg-white p-0 backdrop:bg-black/40"
    >
      <div className="p-6">
        <h2 id="confirm-title" className={`text-xl font-medium ${INK}`}>
          {title}
        </h2>
        <p id="confirm-message" className="mt-2 text-sm leading-6 text-[#6f6f68]">
          {message}
        </p>
        {warning && (
          <p className="mt-3 rounded-2xl bg-[#FAE7DB] p-3 text-sm text-[#8A4B2A]">
            {warning}
          </p>
        )}
        <div className="mt-6 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            className={`h-12 rounded-full bg-[#F3F2EE] text-sm font-medium hover:bg-[#EDEBE5] focus-visible:ring-2 focus-visible:ring-[#1C1C1E]/40 ${INK}`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-12 rounded-full bg-[#1C1C1E] text-sm font-medium text-white focus-visible:ring-2 focus-visible:ring-[#1C1C1E]/40 focus-visible:ring-offset-2"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}

export default function AttendanceClient({isDash=false}) {
  const [mode, setMode] = useState("office");
  const [attendance, setAttendance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [locationStatus, setLocationStatus] = useState("");
  const [now, setNow] = useState(null);
  const [pendingAction, setPendingAction] = useState(null); // "check-in" | "check-out" | null

  // Live clock (set after mount to avoid hydration mismatch)
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 10000);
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

  // Live worked time: from the check-in moment until now. After check-out the
  // server's final figure is used.
  const checkInTime = attendance?.checkIn?.timestamp
    ? new Date(attendance.checkIn.timestamp).getTime()
    : null;
  const isLive = canCheckOut && checkInTime != null && now != null;

  const workedMinutes = isLive
    ? Math.max(0, Math.floor((now.getTime() - checkInTime) / 60000))
    : attendance?.workedMinutes || 0;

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
    ? { label: "Day completed", style: "bg-[#D5E8CF] text-[#3F6B35]" }
    : checkedIn
      ? { label: "Checked in", style: "bg-[#DCE6F7] text-[#3D4F8A]" }
      : { label: "Not checked in", style: "bg-white/70 text-[#5b5b55]" };

  const buttonLabel = submitting
    ? "Please wait..."
    : canCheckIn
      ? mode === "office"
        ? "Check in at office"
        : "Check in from home"
      : mode === "office"
        ? "Check out at office"
        : "Check out from home";

  // Confirmation modal content
  const isCheckOutPending = pendingAction === "check-out";
  const placeText = activeMode === "office" ? "at the office" : "from home";
  const shortBy =
    isCheckOutPending && requiredMinutes > 0
      ? Math.max(0, requiredMinutes - workedMinutes)
      : 0;

  const confirmAction = () => {
    const action = pendingAction;
    setPendingAction(null);
    if (action) submitAttendance(action);
  };

  return (
    <div className={`${isDash? "":"min-h-screen"} bg-[#F3F2EE]`}>
      <div className={`mx-auto ${isDash? "w-full": "max-w-[1200px] space-y-6 p-4 sm:p-6 lg:p-8"}  `}>
        {/* Header */}
        {!isDash && (
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-sm text-[#6f6f68]">
                {dateText || "Mark your attendance for today"}
              </p>
              <h1 className={`mt-2 text-[40px] font-light leading-[1.05] tracking-tight sm:text-5xl ${INK}`}>
                Attendance
              </h1>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={loadAttendance}
                disabled={loading || submitting}
                aria-label="Refresh attendance"
                title="Refresh"
                className={`flex h-11 w-11 items-center justify-center rounded-full bg-white outline-none transition-colors hover:bg-[#EDEBE5] focus-visible:ring-2 focus-visible:ring-[#1C1C1E]/40 disabled:opacity-50 ${INK}`}
              >
                <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
              </button>

              <Link
                href="/dashboard/attendance/history"
                aria-label="Attendance history"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#1C1C1E] px-5 text-sm font-medium text-white outline-none transition-transform hover:scale-[1.03] focus-visible:ring-2 focus-visible:ring-[#1C1C1E]/40 focus-visible:ring-offset-2"
              >
                <History size={16} />
              </Link>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:gap-5 lg:grid-cols-12">
          {/* Action panel */}
          <div className={`${isDash? "lg:col-span-12" : "lg:col-span-7"}`}>
            <Card tone="sage">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <Dot color="#7FA06B">Current time</Dot>
                  <p className={`mt-3 text-6xl font-light tabular-nums tracking-tight sm:text-7xl ${INK}`}>
                    {clockText}
                  </p>
                </div>

                <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${status.style}`}>
                  {status.label}
                </span>
              </div>

              {/* Mode toggle */}
              <div
                role="radiogroup"
                aria-label="Attendance mode"
                className="mt-8 grid grid-cols-2 gap-1 rounded-full bg-black/[0.06] p-1"
              >
                {MODES.map(({ value, label, icon: Icon }) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={mode === value}
                    disabled={checkedIn || submitting}
                    onClick={() => setMode(value)}
                    className={`flex items-center justify-center gap-2 rounded-full px-3 py-2.5 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#1C1C1E]/40 disabled:cursor-not-allowed ${
                      mode === value
                        ? "bg-white text-[#1C1C1E] shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                        : "text-[#6f7a5c] hover:text-[#1C1C1E] disabled:opacity-60"
                    }`}
                  >
                    <Icon size={16} />
                    {label}
                  </button>
                ))}
              </div>

              {/* Location note */}
              <div className="mt-4 flex items-start gap-3 rounded-[22px] bg-white/60 p-4">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white ${INK}`}>
                  <MapPin size={16} />
                </span>
                <div>
                  <p className={`text-sm font-medium ${INK}`}>
                    {mode === "office"
                      ? "Office location check"
                      : "Your location is recorded"}
                  </p>
                  <p className="mt-0.5 text-xs leading-5 text-[#6f6f68]">
                    {mode === "office"
                      ? "You need to be within 100 metres of the registered office to check in and out."
                      : "Your GPS location is saved with your attendance. No distance limit applies."}
                  </p>
                </div>
              </div>

              {/* Action */}
              <div className="mt-6">
                {loading ? (
                  <div className="flex justify-center py-6">
                    <Loader2 className="animate-spin text-[#6f7a5c]" />
                  </div>
                ) : checkedOut ? (
                  <div className="flex items-center gap-4 rounded-[22px] bg-white p-5">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#D5E8CF] text-[#3F6B35]">
                      <CheckCircle2 size={24} />
                    </span>
                    <div>
                      <p className={`font-medium ${INK}`}>You’re done for today</p>
                      <p className="mt-0.5 text-sm text-[#6f6f68]">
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
                        setPendingAction(canCheckIn ? "check-in" : "check-out")
                      }
                      className="flex h-14 w-full items-center justify-center gap-3 rounded-full bg-[#1C1C1E] px-6 text-base font-medium text-white outline-none transition-transform hover:scale-[1.01] focus-visible:ring-2 focus-visible:ring-[#1C1C1E]/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {submitting ? (
                        <Loader2 size={20} className="animate-spin" />
                      ) : canCheckIn ? (
                        <LogIn size={20} />
                      ) : (
                        <LogOut size={20} />
                      )}
                      {buttonLabel}
                    </button>

                    {locationStatus && (
                      <p role="status" className="text-center text-sm text-[#6f7a5c]">
                        {locationStatus}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Today summary */}
          {!isDash && (
            <div className="lg:col-span-5">
              <Card tone="sky">
                <Dot color="#8C9FD4">Today</Dot>

                <p className={`mt-3 text-5xl font-light tabular-nums tracking-tight sm:text-6xl ${INK}`}>
                  {formatMinutes(workedMinutes)}
                </p>
                <p className="mt-1 flex items-center gap-2 text-sm text-[#55554f]">
                  {isLive && (
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#6E9A5B] opacity-60" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-[#6E9A5B]" />
                    </span>
                  )}
                  {checkedOut ? "Total worked today" : isLive ? "Worked so far · updating live" : "Worked so far"}
                </p>

                <div className="mt-6 grid grid-cols-2 gap-2.5">
                  <Tile icon={LogIn} label="Check in" value={attendance?.checkIn?.time || "--:--"} />
                  <Tile icon={LogOut} label="Check out" value={attendance?.checkOut?.time || "--:--"} />
                </div>

                {/* Progress toward required time */}
                <div className="mt-2.5 rounded-2xl bg-white/70 p-4">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex items-center gap-2 text-[#55554f]">
                      <Timer size={16} />
                      Required time
                    </span>
                    <span className={`font-medium ${INK}`}>
                      {requiredMinutes != null
                        ? formatMinutes(requiredMinutes)
                        : "Starts at check in"}
                    </span>
                  </div>

                  {progress != null && (
                    <>
                      <div
                        className="mt-3 h-2 overflow-hidden rounded-full bg-black/[0.07]"
                        role="progressbar"
                        aria-valuenow={progress}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label="Working time completed"
                      >
                        <div
                          className={`h-full rounded-full transition-all ${
                            progress >= 100 ? "bg-[#6E9A5B]" : "bg-[#1C1C1E]"
                          }`}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <p className="mt-2 text-xs text-[#6f6f68]">
                        {progress >= 100
                          ? "Required working time completed."
                          : `${progress}% of required time completed.`}
                      </p>
                    </>
                  )}
                </div>
              </Card>
            </div>
          )}
        </div>

        {/* Details */}
        {attendance && !isDash && (
          <Card tone="white">
            <Dot color="#A78BD0">Today’s attendance details</Dot>

            <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-[22px] p-4" style={{ background: TONES.lavender }}>
                <p className="text-xs text-[#6f6f68]">Mode</p>
                <p className={`mt-1.5 text-base font-medium ${INK}`}>
                  {activeMode === "office" ? "Office" : "Work from home"}
                </p>
              </div>

              <div className="rounded-[22px] p-4" style={{ background: TONES.cream }}>
                <p className="text-xs text-[#6f6f68]">Status</p>
                <p className={`mt-1.5 text-base font-medium capitalize ${INK}`}>
                  {String(attendance.status || "").replaceAll("_", " ") || "-"}
                </p>
              </div>

              <div className="rounded-[22px] p-4" style={{ background: TONES.mint }}>
                <p className="text-xs text-[#6f6f68]">Check-in location</p>
                <p className={`mt-1.5 break-words text-base font-medium tabular-nums ${INK}`}>
                  {attendance.checkIn?.latitude != null
                    ? `${attendance.checkIn.latitude.toFixed(5)}, ${attendance.checkIn.longitude.toFixed(5)}`
                    : "Not available"}
                </p>
              </div>

              {attendance.checkOut?.latitude != null && (
                <div className="rounded-[22px] p-4" style={{ background: TONES.peach }}>
                  <p className="text-xs text-[#6f6f68]">Check-out location</p>
                  <p className={`mt-1.5 break-words text-base font-medium tabular-nums ${INK}`}>
                    {attendance.checkOut.latitude.toFixed(5)},{" "}
                    {attendance.checkOut.longitude.toFixed(5)}
                  </p>
                </div>
              )}
            </div>
          </Card>
        )}
      </div>

      <ConfirmModal
        open={pendingAction !== null}
        title={isCheckOutPending ? "Check out now?" : "Check in now?"}
        message={
          isCheckOutPending
            ? `You are checking out ${placeText} at ${clockText}, after ${formatMinutes(workedMinutes)} of work.`
            : `You are checking in ${placeText} at ${clockText}. Your current location will be recorded.`
        }
        warning={
          shortBy > 0
            ? `You are ${formatMinutes(shortBy)} short of your required time.`
            : null
        }
        confirmLabel={isCheckOutPending ? "Check out" : "Check in"}
        onConfirm={confirmAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}