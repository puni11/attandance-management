
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  Clock3,
  MapPin,
  Building2,
  Monitor,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Filter,
} from "lucide-react";
import { toast } from "sonner";

function formatMinutes(value) {
  const minutes = Number(value || 0);
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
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
    present: "bg-green-50 text-green-700",
    late: "bg-orange-50 text-orange-700",
    half_day: "bg-amber-50 text-amber-700",
    late_pending: "bg-blue-50 text-blue-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
        styles[status] || "bg-gray-100 text-gray-700"
      }`}
    >
      {String(status || "unknown").replaceAll("_", " ")}
    </span>
  );
}

function LocationDetails({ location, title }) {
  if (!location?.latitude || !location?.longitude) {
    return <span className="text-gray-400">Not available</span>;
  }

  const url = `https://www.google.com/maps?q=${location.latitude},${location.longitude}`;

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-xs text-violet-700 hover:underline"
      title={title}
    >
      <MapPin size={13} />
      View location
    </a>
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

  const fetchHistory = useCallback(async (page = 1) => {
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
      setSummary(data.summary || {});
      setPagination(data.pagination || {});
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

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

  const StatCard = ({ title, value, icon: Icon, description }) => (
    <div className="rounded-2xl border border-gray-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{title}</p>
        <Icon size={19} className="text-violet-600" />
      </div>

      <p className="mt-3 text-2xl font-bold text-gray-900">
        {value}
      </p>

      {description && (
        <p className="mt-1 text-xs text-gray-400">{description}</p>
      )}
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Attendance History
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            View your previous attendance and working hours.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchHistory(pagination.page || 1)}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          title="Total Records"
          value={summary.totalDays || 0}
          icon={CalendarDays}
          description="Matching attendance records"
        />

        <StatCard
          title="Present"
          value={summary.presentDays || 0}
          icon={CheckCircleIcon}
        />

        <StatCard
          title="Late"
          value={summary.lateDays || 0}
          icon={Clock3}
        />

        <StatCard
          title="Half Days"
          value={summary.halfDays || 0}
          icon={CalendarDays}
        />
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <Filter size={18} className="text-violet-600" />
          <h2 className="font-semibold text-gray-900">
            Filter Attendance
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-gray-500">
              From Date
            </label>
            <input
              type="date"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(event) => updateFilter("from", event.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-gray-500">
              To Date
            </label>
            <input
              type="date"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(event) => updateFilter("to", event.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-gray-500">
              Attendance Mode
            </label>
            <select
              value={filters.mode}
              onChange={(event) => updateFilter("mode", event.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-violet-500"
            >
              <option value="">All Modes</option>
              <option value="office">Office</option>
              <option value="web">Web</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-gray-500">
              Status
            </label>
            <select
              value={filters.status}
              onChange={(event) => updateFilter("status", event.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-violet-500"
            >
              <option value="">All Statuses</option>
              <option value="present">Present</option>
              <option value="late">Late</option>
              <option value="half_day">Half Day</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={clearFilters}
              className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Records */}
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 p-5">
          <h2 className="font-semibold text-gray-900">
            Attendance Records
          </h2>

          <span className="text-xs text-gray-500">
            {pagination.total || 0} records found
          </span>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <RefreshCw className="animate-spin text-violet-600" />
          </div>
        ) : records.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <CalendarDays className="mx-auto text-gray-300" size={38} />
            <p className="mt-3 font-semibold text-gray-700">
              No attendance records found
            </p>
            <p className="mt-1 text-sm text-gray-400">
              Try changing your filters.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[1050px] text-left">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-5 py-4">Date</th>
                    <th className="px-5 py-4">Mode</th>
                    <th className="px-5 py-4">Check In</th>
                    <th className="px-5 py-4">Check Out</th>
                    <th className="px-5 py-4">Working Hours</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Locations</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {records.map((record) => (
                    <tr key={record._id} className="hover:bg-gray-50">
                      <td className="px-5 py-4 text-sm font-medium text-gray-800">
                        {formatDate(record.dateKey)}
                      </td>

                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-2 text-sm capitalize text-gray-700">
                          {record.attendanceType === "office" ? (
                            <Building2 size={16} />
                          ) : (
                            <Monitor size={16} />
                          )}
                          {record.attendanceType}
                          {record.isSaturdayWfh && (
                            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                              Saturday WFH
                            </span>
                          )}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-700">
                        {record.checkIn?.time || "--"}
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-700">
                        {record.checkOut?.time || "Not checked out"}
                      </td>

                      <td className="px-5 py-4 text-sm font-medium text-gray-700">
                        {formatMinutes(record.workedMinutes)}
                      </td>

                      <td className="px-5 py-4">
                        <StatusBadge status={record.status} />
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-col items-start gap-2">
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
            <div className="divide-y divide-gray-100 lg:hidden">
              {records.map((record) => (
                <div key={record._id} className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-gray-900">
                        {formatDate(record.dateKey)}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs capitalize text-gray-500">
                        {record.attendanceType === "office" ? (
                          <Building2 size={14} />
                        ) : (
                          <Monitor size={14} />
                        )}
                        {record.attendanceType}
                        {record.isSaturdayWfh && " · Saturday WFH"}
                      </p>
                    </div>
                    <StatusBadge status={record.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-gray-400">Check In</p>
                      <p className="mt-1 text-sm font-semibold text-gray-800">
                        {record.checkIn?.time || "--"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">Check Out</p>
                      <p className="mt-1 text-sm font-semibold text-gray-800">
                        {record.checkOut?.time || "--"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">Working Hours</p>
                      <p className="mt-1 text-sm font-semibold text-gray-800">
                        {formatMinutes(record.workedMinutes)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">Locations</p>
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
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-5 py-4">
            <p className="text-xs text-gray-500">
              Page {pagination.page} of {pagination.totalPages}
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1 || loading}
                onClick={() => fetchHistory(pagination.page - 1)}
                className="flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40"
              >
                <ChevronLeft size={16} />
                Previous
              </button>

              <button
                type="button"
                disabled={
                  pagination.page >= pagination.totalPages || loading
                }
                onClick={() => fetchHistory(pagination.page + 1)}
                className="flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40"
              >
                Next
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CheckCircleIcon({ size = 19, className = "" }) {
  return (
    <span className={className}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <path d="m9 11 3 3L22 4" />
      </svg>
    </span>
  );
}
