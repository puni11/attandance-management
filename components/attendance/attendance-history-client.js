
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  Clock3,
  MapPin,
  Building2,
  Monitor,
  HomeIcon,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Filter,
  CheckCircle2,
  History,
  X,
} from "lucide-react";
import { toast } from "sonner";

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

function Card({ tone = "white", className = "", children }) {
  return (
    <section
      className={`rounded-[28px] p-5 sm:p-6 ${className}`}
      style={{ background: TONES[tone] }}
    >
      {children}
    </section>
  );
}

function Dot({ color, children }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-[#55554f]">
      <span
        className="h-2 w-2 rounded-full"
        style={{ background: color }}
      />
      {children}
    </span>
  );
}

function formatMinutes(value) {
  const minutes = Number(value || 0);
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

function formatDate(value) {
  if (!value) return "-";

  const [year, month, day] = value.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function StatusBadge({ status }) {
  const styles = {
    present: "bg-[#D5E8CF] text-[#3F6B35]",
    late: "bg-[#FAE7DB] text-[#A35F35]",
    half_day: "bg-[#F7EFD6] text-[#98732D]",
    late_pending: "bg-[#DCE6F7] text-[#3D4F8A]",
  };

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-medium capitalize ${
        styles[status] || "bg-[#ECEBE6] text-[#66665F]"
      }`}
    >
      {String(status || "unknown").replaceAll("_", " ")}
    </span>
  );
}


function LocationDetails({ location, title }) {
  const [isOpen, setIsOpen] = useState(false);

  if (
    location?.latitude == null ||
    location?.longitude == null
  ) {
    return (
      <span className="text-xs text-[#aaa9a1]">
        Not available
      </span>
    );
  }

  const latitude = location.latitude;
  const longitude = location.longitude;

  const mapUrl = `https://maps.google.com/maps?q=${latitude},${longitude}&z=17&output=embed`;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#697D55] transition-colors hover:text-[#1C1C1E] hover:underline"
      >
        <MapPin size={13} />
        View location
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => setIsOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={title || "Attendance location"}
            className="w-full max-w-2xl overflow-hidden rounded-[28px] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[#EEEDE8] p-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#DFF1E8] text-[#54785D]">
                    <MapPin size={17} />
                  </span>

                  <div>
                    <h3 className="font-medium text-[#1C1C1E]">
                      {title || "Attendance Location"}
                    </h3>
                    <p className="text-xs text-[#85857d]">
                      Recorded GPS location
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F3F2EE] text-[#55554f] transition-colors hover:bg-[#E9E7E0]"
                aria-label="Close map"
              >
                <X size={17} />
              </button>
            </div>

            {/* Map */}
            <div className="p-4">
              <div className="overflow-hidden rounded-[20px] bg-[#F3F2EE]">
                <iframe
                  title={title || "Attendance location map"}
                  src={mapUrl}
                  width="100%"
                  height="380"
                  style={{ border: 0 }}
                  loading="lazy"
                  allowFullScreen
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>

              {/* Coordinates */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F3F2EE] p-4">
                <div>
                  <p className="text-xs text-[#85857d]">
                    Latitude / Longitude
                  </p>
                  <p className="mt-1 text-sm font-medium tabular-nums text-[#1C1C1E]">
                    {Number(latitude).toFixed(6)},{" "}
                    {Number(longitude).toFixed(6)}
                  </p>
                </div>

                <a
                  href={`https://www.google.com/maps?q=${latitude},${longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full bg-[#1C1C1E] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#3b3b3d]"
                >
                  Open in Google Maps
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}


function StatCard({ title, value, icon: Icon, tone = "white", description }) {
  return (
    <div
      className="rounded-[24px] p-4 sm:p-5"
      style={{ background: TONES[tone] }}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-[#6f6f68]">{title}</p>
        <Icon size={18} className="text-[#6f7a5c]" />
      </div>

      <p className={`mt-3 text-3xl font-light tabular-nums ${INK}`}>
        {value}
      </p>

      {description && (
        <p className="mt-1 text-[11px] text-[#85857d]">{description}</p>
      )}
    </div>
  );
}

export default function AttendanceHistoryClient() {
  const [records, setRecords] = useState([]);

  const [summary, setSummary] = useState({
    totalDays: 0,
    presentDays: 0,
    lateDays: 0,
    halfDays: 0,
    totalWorkedMinutes: 0,
  });

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const [filters, setFilters] = useState({
    from: "",
    to: "",
    mode: "",
    status: "",
  });

  const [loading, setLoading] = useState(true);

  const fetchHistory = useCallback(
    async (page = 1) => {
      try {
        setLoading(true);

        const params = new URLSearchParams({
          page: String(page),
          limit: "10",
        });

        Object.entries(filters).forEach(([key, value]) => {
          if (value) params.set(key, value);
        });

        const response = await fetch(
          `/api/attendance/history?${params.toString()}`,
          { cache: "no-store" }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load attendance.");
        }

        setRecords(data.attendance || []);

        setSummary({
          totalDays: 0,
          presentDays: 0,
          lateDays: 0,
          halfDays: 0,
          totalWorkedMinutes: 0,
          ...(data.summary || {}),
        });

        setPagination({
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
          ...(data.pagination || {}),
        });
      } catch (error) {
        toast.error(error.message || "Unable to load attendance.");
      } finally {
        setLoading(false);
      }
    },
    [filters]
  );

  useEffect(() => {
    fetchHistory(1);
  }, [fetchHistory]);

  const updateFilter = (key, value) => {
    setFilters((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  const clearFilters = () => {
    setFilters({
      from: "",
      to: "",
      mode: "",
      status: "",
    });
  };

  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <div className="min-h-screen bg-[#F3F2EE]">
      <div className="mx-auto w-full max-w-[1400px] space-y-5 p-4 sm:p-6 lg:p-8">

        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Dot color="#A78BD0">Attendance overview</Dot>

            <h1
              className={`mt-2 text-[38px] font-light leading-tight tracking-tight sm:text-5xl ${INK}`}
            >
              Attendance History
            </h1>

            <p className="mt-2 text-sm text-[#85857d]">
              View your previous attendance and working hours.
            </p>
          </div>

          <button
            type="button"
            onClick={() => fetchHistory(pagination.page || 1)}
            disabled={loading}
            className="flex h-11 items-center gap-2 rounded-full bg-[#1C1C1E] px-5 text-sm font-medium text-white transition-transform hover:scale-[1.02] disabled:opacity-50"
          >
            <RefreshCw
              size={15}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <StatCard
            title="Total Records"
            value={summary.totalDays || 0}
            icon={CalendarDays}
            tone="sage"
            description="Matching records"
          />

          <StatCard
            title="Present"
            value={summary.presentDays || 0}
            icon={CheckCircle2}
            tone="mint"
            description="Present days"
          />

          <StatCard
            title="Late"
            value={summary.lateDays || 0}
            icon={Clock3}
            tone="peach"
            description="Late arrivals"
          />

          <StatCard
            title="Half Days"
            value={summary.halfDays || 0}
            icon={CalendarDays}
            tone="lavender"
            description="Half-day attendance"
          />
        </div>

        {/* Filters */}
        <Card tone="white">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E9E2F5] text-[#77649B]">
                <Filter size={17} />
              </span>

              <div>
                <h2 className={`font-medium ${INK}`}>
                  Filter attendance
                </h2>
                <p className="text-xs text-[#85857d]">
                  Find records by date, mode or status
                </p>
              </div>
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F2EE] px-4 py-2 text-xs font-medium text-[#66665F] transition-colors hover:bg-[#E9E7E0]"
              >
                <X size={13} />
                Clear filters
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-2 block text-xs font-medium text-[#85857d]">
                From date
              </label>
              <input
                type="date"
                value={filters.from}
                max={filters.to || undefined}
                onChange={(event) =>
                  updateFilter("from", event.target.value)
                }
                className="h-11 w-full rounded-xl border border-[#E9E7E0] bg-[#F9F8F5] px-3 text-sm text-[#1C1C1E] outline-none transition-colors focus:border-[#9BAE84]"
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-medium text-[#85857d]">
                To date
              </label>
              <input
                type="date"
                value={filters.to}
                min={filters.from || undefined}
                onChange={(event) =>
                  updateFilter("to", event.target.value)
                }
                className="h-11 w-full rounded-xl border border-[#E9E7E0] bg-[#F9F8F5] px-3 text-sm text-[#1C1C1E] outline-none transition-colors focus:border-[#9BAE84]"
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-medium text-[#85857d]">
                Attendance mode
              </label>
              <select
                value={filters.mode}
                onChange={(event) =>
                  updateFilter("mode", event.target.value)
                }
                className="h-11 w-full rounded-xl border border-[#E9E7E0] bg-[#F9F8F5] px-3 text-sm text-[#1C1C1E] outline-none focus:border-[#9BAE84]"
              >
                <option value="">All Modes</option>
                <option value="office">Office</option>
                <option value="web">WFH</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-xs font-medium text-[#85857d]">
                Status
              </label>
              <select
                value={filters.status}
                onChange={(event) =>
                  updateFilter("status", event.target.value)
                }
                className="h-11 w-full rounded-xl border border-[#E9E7E0] bg-[#F9F8F5] px-3 text-sm text-[#1C1C1E] outline-none focus:border-[#9BAE84]"
              >
                <option value="">All Statuses</option>
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="half_day">Half Day</option>
              </select>
            </div>
          </div>
        </Card>

        {/* Attendance Records */}
        <Card tone="white" className="!p-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#DFF1E8] text-[#54785D]">
                <History size={18} />
              </span>

              <div>
                <h2 className={`font-medium ${INK}`}>
                  Attendance Records
                </h2>
                <p className="text-xs text-[#85857d]">
                  Your attendance activity
                </p>
              </div>
            </div>

            <span className="rounded-full bg-[#F3F2EE] px-3 py-1.5 text-xs text-[#6f6f68]">
              {pagination.total || 0} records
            </span>
          </div>

          <div className="h-px bg-[#EEEDE8]" />

          {loading ? (
            <div className="flex min-h-[240px] items-center justify-center">
              <RefreshCw
                size={23}
                className="animate-spin text-[#81966C]"
              />
            </div>
          ) : records.length === 0 ? (
            <div className="flex min-h-[260px] flex-col items-center justify-center px-5 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F3F2EE] text-[#85857d]">
                <CalendarDays size={25} />
              </span>

              <h3 className={`mt-4 font-medium ${INK}`}>
                No attendance records found
              </h3>

              <p className="mt-1 text-sm text-[#85857d]">
                Try changing your filters to see more records.
              </p>

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 rounded-full bg-[#1C1C1E] px-5 py-2 text-xs font-medium text-white"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[950px] border-collapse text-left">
                  <thead>
                    <tr className="bg-[#F8F7F3] text-[10px] font-semibold uppercase tracking-wider text-[#85857d]">
                      <th className="px-5 py-4 font-medium">Date</th>
                      <th className="px-5 py-4 font-medium">Mode</th>
                      <th className="px-5 py-4 font-medium">Check In</th>
                      <th className="px-5 py-4 font-medium">Check Out</th>
                      <th className="px-5 py-4 font-medium">Working Hours</th>
                      <th className="px-5 py-4 font-medium">Status</th>
                      <th className="px-5 py-4 font-medium">Locations</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#EEEDE8]">
                    {records.map((record) => (
                      <tr
                        key={record._id}
                        className="transition-colors hover:bg-[#FAF9F6]"
                      >
                        <td className="whitespace-nowrap px-5 py-4">
                          <p className={`text-sm font-medium ${INK}`}>
                            {formatDate(record.dateKey)}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F3F2EE] text-[#6f6f68]">
                              {record.attendanceType === "office" ? (
                                <Building2 size={15} />
                              ) : (
                                <HomeIcon size={15} />
                              )}
                            </span>

                            <div>
                              <p className="text-sm font-medium capitalize text-[#44443F]">
                                {record.attendanceType === "web"
                                  ? "WFH"
                                  : record.attendanceType || "-"}
                              </p>

                              {record.isSaturdayWfh && (
                                <p className="text-[10px] text-[#85857d]">
                                  Saturday WFH
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <span className="text-sm font-medium tabular-nums text-[#44443F]">
                            {record.checkIn?.time || "--"}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <span className="text-sm tabular-nums text-[#6f6f68]">
                            {record.checkOut?.time || "--"}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <span className="text-sm font-medium tabular-nums text-[#44443F]">
                            {formatMinutes(record.workedMinutes)}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <StatusBadge status={record.status} />
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex flex-col items-start gap-1.5">
                            <LocationDetails
                              location={record.checkIn}
                              title="Check-in location"
                            />

                            {record.checkOut && (
                              <LocationDetails
                                location={record.checkOut}
                                title="Check-out location"
                              />
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="divide-y divide-[#EEEDE8] md:hidden">
                {records.map((record) => (
                  <div key={record._id} className="space-y-4 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E9E2F5] text-[#77649B]">
                          <CalendarDays size={17} />
                        </span>

                        <div>
                          <p className={`text-sm font-medium ${INK}`}>
                            {formatDate(record.dateKey)}
                          </p>

                          <p className="mt-0.5 flex items-center gap-1.5 text-xs capitalize text-[#85857d]">
                            {record.attendanceType === "office" ? (
                              <Building2 size={13} />
                            ) : (
                              <HomeIcon size={13} />
                            )}

                            {record.attendanceType === "web"
                              ? "WFH"
                              : record.attendanceType || "-"}

                            {record.isSaturdayWfh && " · Saturday WFH"}
                          </p>
                        </div>
                      </div>

                      <StatusBadge status={record.status} />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-[#F3F2EE] p-3">
                        <p className="text-[11px] text-[#85857d]">
                          Check In
                        </p>
                        <p className={`mt-1 text-sm font-medium tabular-nums ${INK}`}>
                          {record.checkIn?.time || "--"}
                        </p>
                      </div>

                      <div className="rounded-2xl bg-[#F3F2EE] p-3">
                        <p className="text-[11px] text-[#85857d]">
                          Check Out
                        </p>
                        <p className={`mt-1 text-sm font-medium tabular-nums ${INK}`}>
                          {record.checkOut?.time || "--"}
                        </p>
                      </div>

                      <div className="rounded-2xl bg-[#DFF1E8] p-3">
                        <p className="text-[11px] text-[#6f6f68]">
                          Working Hours
                        </p>
                        <p className={`mt-1 text-sm font-medium tabular-nums ${INK}`}>
                          {formatMinutes(record.workedMinutes)}
                        </p>
                      </div>

                      <div className="rounded-2xl bg-[#E6EDFB] p-3">
                        <p className="text-[11px] text-[#6f6f68]">
                          Locations
                        </p>

                        <div className="mt-1 flex flex-col items-start gap-1">
                          <LocationDetails location={record.checkIn} />

                          {record.checkOut && (
                            <LocationDetails location={record.checkOut} />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Pagination */}
          {!loading && records.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EEEDE8] px-5 py-4 sm:px-6">
              <p className="text-xs text-[#85857d]">
                Showing page{" "}
                <span className="font-medium text-[#1C1C1E]">
                  {pagination.page || 1}
                </span>{" "}
                of{" "}
                <span className="font-medium text-[#1C1C1E]">
                  {pagination.totalPages || 1}
                </span>
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1 || loading}
                  onClick={() => fetchHistory(pagination.page - 1)}
                  className="flex h-9 items-center gap-1.5 rounded-full border border-[#E9E7E0] px-4 text-xs font-medium text-[#55554f] transition-colors hover:bg-[#F3F2EE] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={14} />
                  Previous
                </button>

                <button
                  type="button"
                  disabled={
                    pagination.page >= pagination.totalPages || loading
                  }
                  onClick={() => fetchHistory(pagination.page + 1)}
                  className="flex h-9 items-center gap-1.5 rounded-full bg-[#1C1C1E] px-4 text-xs font-medium text-white transition-colors hover:bg-[#3b3b3d] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
