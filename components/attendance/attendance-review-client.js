"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  RefreshCw,
  Search,
  Download,
  Users,
  Clock3,
  AlertTriangle,
  LogOut,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Filter,
  CalendarCheck,
  ExternalLink,
  MapPin,
  X,
} from "lucide-react";

const FILTERS = [
  { value: "all", label: "All Attendance" },
  { value: "late", label: "Late Arrivals" },
  { value: "half_day", label: "Half Days" },
  { value: "incomplete", label: "Incomplete Checkout" },
];

function formatTime(value) {
  if (!value) return "—";

  if (typeof value === "string") {
    const [hours, minutes] = value.split(":");
    const hour = Number(hours);
    return `${hour % 12 || 12}:${minutes} ${hour >= 12 ? "PM" : "AM"}`;
  }

  return "—";
}

function formatDuration(value) {
  const minutes = Number(value || 0);
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function downloadCsv(records, date) {
  const headers = [
    "Employee Code",
    "Employee Name",
    "Email",
    "Status",
    "Date",
    "Check In",
    "Check Out",
    "Worked",
    "Required Minutes",
    "Mode",
  ];

  const rows = records.map((record) => [
    record.employee.employeeCode,
    record.employee.name,
    record.employee.email,
    record.status,
    record.dateKey,
    record.checkIn?.time || "",
    record.checkOut?.time || "",
    formatDuration(record.workedMinutes),
    record.requiredWorkingMinutes ?? "",
    record.isSaturdayWfh ? "Saturday WFH" : record.mode,
  ]);

  const escape = (value) =>
    `"${String(value ?? "").replaceAll('"', '""')}"`;

  const csv = [
    headers.map(escape).join(","),
    ...rows.map((row) => row.map(escape).join(",")),
  ].join("\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `attendance-review-${date}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

const hasCoords = (point) =>
  point?.latitude != null && point?.longitude != null;

function LocationModal({ record, onClose }) {
  const ref = useRef(null);
  const points = [
    { key: "in", label: "Check in", data: record.checkIn },
    { key: "out", label: "Check out", data: record.checkOut },
  ].filter((point) => hasCoords(point.data));

  const [selected, setSelected] = useState(points[0].key);
  const point = points.find((item) => item.key === selected) || points[0];
  const { latitude, longitude, distanceFromOffice, time } = point.data;
  const query = `${latitude},${longitude}`;

  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current.close()}
      aria-label={`Location of ${record.employee.name}`}
      className="m-auto w-[calc(100%-2rem)] max-w-2xl rounded-[24px] bg-[#FAF9F6] p-0 text-left backdrop:bg-black/40"
    >
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#252521]">
              {record.employee.name}
            </h2>
            <p className="mt-0.5 text-xs text-[#85847C]">
              {point.label} at {formatTime(time)} on {record.dateKey}
              {distanceFromOffice != null &&
                `, ${Math.round(distanceFromOffice)} m from office`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => ref.current.close()}
            aria-label="Close"
            className="rounded-full border border-[#E4E1D8] bg-white p-2 text-[#55554D] hover:bg-[#F3F2EE]"
          >
            <X size={16} />
          </button>
        </div>

        {points.length > 1 && (
          <div className="mt-3 flex gap-2">
            {points.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-pressed={item.key === point.key}
                onClick={() => setSelected(item.key)}
                className={`rounded-full px-4 py-2 text-xs font-semibold ${
                  item.key === point.key
                    ? "bg-[#292A25] text-white"
                    : "border border-[#E9E6DC] bg-white text-[#68675F]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        <iframe
          key={query}
          title="Google Maps location"
          src={`https://www.google.com/maps?q=${query}&z=17&output=embed`}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="mt-4 h-[60vh] max-h-[420px] w-full rounded-2xl border border-[#E8E5DC]"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="tabular-nums text-[#68675F]">
            {Number(latitude).toFixed(5)}, {Number(longitude).toFixed(5)}
          </span>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${query}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-[#55554D] underline"
          >
            Open in Google Maps
            <ExternalLink size={13} />
          </a>
        </div>
      </div>
    </dialog>
  );
}

function LocationButton({ record, onView }) {
  if (!hasCoords(record.checkIn) && !hasCoords(record.checkOut)) {
    return <span className="text-xs text-[#96948A]">No location</span>;
  }

  return (
    <button
      type="button"
      onClick={() => onView(record)}
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E4E1D8] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#55554D] hover:bg-[#F3F2EE]"
    >
      <MapPin size={13} />
      View location
    </button>
  );
}

function StatCard({ title, value, icon: Icon, subtitle, color }) {
  const themes = {
    neutral: "bg-[#FAF9F6] text-[#68675F] bg-[#EFEEE8]",
    peach: "bg-[#F5EAE5] text-[#A66B5D] bg-white/70",
    amber: "bg-[#F8EEDB] text-[#9A7534] bg-white/70",
    sage: "bg-[#EAEFE6] text-[#647B62] bg-white/70",
  };

  const theme = themes[color] || themes.neutral;

  return (
    <div className={`rounded-[22px] border border-[#E9E6DC] p-5 ${theme.split(" ")[0]}`}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-[#85847C]">{title}</p>
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${theme.split(" ").slice(1).join(" ")}`}>
          <Icon size={19} />
        </span>
      </div>

      <p className="mt-4 text-3xl font-bold tabular-nums tracking-tight text-[#252521]">
        {value ?? 0}
      </p>

      <p className="mt-1 text-xs text-[#96948A]">{subtitle}</p>
    </div>
  );
}

function StatusBadge({ status }) {
  const styles = {
    present: "bg-[#E5F0E7] text-[#477451]",
    late: "bg-[#F8EEDB] text-[#9A7534]",
    half_day: "bg-[#F5EAE5] text-[#A66B5D]",
  };

  const labels = {
    present: "Present",
    late: "Late",
    half_day: "Half Day",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold ${
        styles[status] || "bg-[#EFEEE8] text-[#68675F]"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {labels[status] || status}
    </span>
  );
}

function CheckoutBadge({ completed }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
        completed
          ? "bg-[#E5F0E7] text-[#477451]"
          : "bg-[#F8EEDB] text-[#9A7534]"
      }`}
    >
      {completed ? "✓ Completed" : "◷ Pending"}
    </span>
  );
}

function TimeValue({ label, value }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#96948A]">
        {label}
      </p>
      <p className="mt-1 text-sm font-bold tabular-nums text-[#35352F]">
        {value}
      </p>
    </div>
  );
}

export default function AttendanceReviewClient({ initialDate, role }) {
  const [date, setDate] = useState(initialDate);
  const [type, setType] = useState("all");
  const [departmentId, setDepartmentId] = useState("");
  const [search, setSearch] = useState("");
  const [departments, setDepartments] = useState([]);
  const [records, setRecords] = useState([]);
  const [counts, setCounts] = useState({});
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [locationRecord, setLocationRecord] = useState(null);

  const loadDepartments = useCallback(async () => {
    if (role === "manager") return;

    try {
      const response = await fetch("/api/departments", {
        cache: "no-store",
      });

      const result = await response.json();

      if (response.ok && result.success) {
        setDepartments(result.departments || []);
      }
    } catch (error) {
      console.error("Department loading failed:", error);
    }
  }, [role]);

  const loadRecords = useCallback(
    async (requestedPage = 1) => {
      setLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({
          date,
          type,
          page: String(requestedPage),
          limit: "20",
        });

        if (departmentId) params.set("departmentId", departmentId);
        if (search.trim()) params.set("search", search.trim());

        const response = await fetch(
          `/api/attendance/review?${params.toString()}`,
          { cache: "no-store" }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load attendance.");
        }

        setRecords(result.records || []);
        setCounts(result.counts || {});
        setPagination(result.pagination || {});
      } catch (error) {
        setError(error.message || "Something went wrong.");
        setRecords([]);
      } finally {
        setLoading(false);
      }
    },
    [date, type, departmentId, search]
  );

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  useEffect(() => {
    loadRecords(1);
  }, [loadRecords]);

  return (
    <div className="min-h-screen bg-[#F3F2EE] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-[1600px] space-y-6">

        {/* Header */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#96948A]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#9DA78A]" />
              Attendance Management
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#252521] sm:text-3xl">
              Attendance Review
            </h1>

            <p className="mt-1.5 text-sm text-[#85847C]">
              Monitor employee attendance, working hours and daily checkouts.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => loadRecords(pagination.page || 1)}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-full border border-[#E4E1D8] bg-[#FAF9F6] px-5 py-2.5 text-sm font-semibold text-[#55554D] transition hover:bg-white disabled:opacity-50"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>

            <button
              type="button"
              onClick={() => downloadCsv(records, date)}
              disabled={!records.length || loading}
              className="inline-flex items-center gap-2 rounded-full bg-[#292A25] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#45463E] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download size={15} />
              Export CSV
            </button>
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Attendance Records"
            value={counts.total}
            subtitle="Records for selected date"
            icon={Users}
            color="neutral"
          />

          <StatCard
            title="Late Arrivals"
            value={counts.late}
            subtitle="Employees marked late"
            icon={Clock3}
            color="amber"
          />

          <StatCard
            title="Half Days"
            value={counts.halfDay}
            subtitle="Automatically marked half-days"
            icon={AlertTriangle}
            color="peach"
          />

          <StatCard
            title="Incomplete Checkout"
            value={counts.incomplete}
            subtitle="Employees not checked out"
            icon={LogOut}
            color="sage"
          />
        </div>

        {/* Filters */}
        <div className="rounded-[24px] border border-[#E8E5DC] bg-[#FAF9F6] p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAECE3] text-[#65735C]">
              <Filter size={15} />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#35352F]">
                Filter attendance
              </h2>
              <p className="text-xs text-[#96948A]">
                Narrow down records by date, department or employee.
              </p>
            </div>
          </div>

          {/* Filter tabs */}
          <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
            {FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => setType(filter.value)}
                className={`shrink-0 rounded-full px-4 py-2.5 text-xs font-semibold transition ${
                  type === filter.value
                    ? "bg-[#292A25] text-white"
                    : "border border-[#E9E6DC] bg-white text-[#68675F] hover:bg-[#F3F2EE]"
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-2 block text-xs font-semibold text-[#68675F]">
                Attendance Date
              </label>

              <div className="relative">
                <CalendarDays
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#96948A]"
                />
                <input
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  className="w-full rounded-2xl border border-[#E8E5DC] bg-white py-3 pl-10 pr-3 text-sm text-[#35352F] outline-none transition focus:border-[#A5AA91]"
                />
              </div>
            </div>

            {role !== "manager" && (
              <div>
                <label className="mb-2 block text-xs font-semibold text-[#68675F]">
                  Department
                </label>

                <select
                  value={departmentId}
                  onChange={(event) => setDepartmentId(event.target.value)}
                  className="w-full rounded-2xl border border-[#E8E5DC] bg-white px-4 py-3 text-sm text-[#35352F] outline-none transition focus:border-[#A5AA91]"
                >
                  <option value="">All Departments</option>
                  {departments.map((department) => (
                    <option key={department._id} value={department._id}>
                      {department.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-2 block text-xs font-semibold text-[#68675F]">
                Search Employee
              </label>

              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#96948A]"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Name, code or email..."
                  className="w-full rounded-2xl border border-[#E8E5DC] bg-white py-3 pl-10 pr-4 text-sm text-[#35352F] outline-none transition placeholder:text-[#AAA89F] focus:border-[#A5AA91]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="rounded-2xl border border-[#EED4CD] bg-[#FBEEEA] px-4 py-3.5 text-sm text-[#A45143]">
            {error}
          </div>
        )}

        {/* Attendance records */}
        <div className="overflow-hidden rounded-[26px] border border-[#E8E5DC] bg-[#FAF9F6]">
          <div className="flex flex-col justify-between gap-3 border-b border-[#EBE8E0] px-5 py-5 sm:flex-row sm:items-center sm:px-6">
            <div>
              <h2 className="text-lg font-bold text-[#252521]">
                Attendance Records
              </h2>
              <p className="mt-1 text-xs text-[#85847C]">
                {pagination.total || 0} matching records · {date}
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs font-medium text-[#85847C]">
              <CalendarCheck size={15} />
              Page {pagination.page || 1} of {pagination.totalPages || 1}
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-16">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#D8D6CC] border-t-[#777D69]" />
              <p className="mt-3 text-sm text-[#85847C]">
                Loading attendance records...
              </p>
            </div>
          ) : records.length === 0 ? (
            <div className="px-5 py-16 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAECE3] text-[#77836B]">
                <CalendarDays size={23} />
              </div>
              <h3 className="mt-4 font-bold text-[#35352F]">
                No attendance records found
              </h3>
              <p className="mt-1 text-sm text-[#85847C]">
                Try changing the date or filters to see other records.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full min-w-[1180px] text-left text-sm">
                  <thead className="bg-[#F3F2EE] text-[10px] uppercase tracking-[0.12em] text-[#85847C]">
                    <tr>
                      <th className="px-5 py-4 font-bold">Employee</th>
                      <th className="px-4 py-4 font-bold">Status</th>
                      <th className="px-4 py-4 font-bold">Check In</th>
                      <th className="px-4 py-4 font-bold">Check Out</th>
                      <th className="px-4 py-4 font-bold">Worked</th>
                      <th className="px-4 py-4 font-bold">Required</th>
                      <th className="px-4 py-4 font-bold">Mode</th>
                      <th className="px-4 py-4 font-bold">Checkout</th>
                      <th className="px-4 py-4 font-bold">Location</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#F0EEE8]">
                    {records.map((record) => (
                      <tr
                        key={record._id}
                        className="transition hover:bg-[#F8F7F2]"
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAECE3] text-xs font-bold text-[#65735C]">
                              {(record.employee.name || "E")
                                .charAt(0)
                                .toUpperCase()}
                            </div>
                            <div>
                              <p className="font-bold text-[#35352F]">
                                {record.employee.name}
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#96948A]">
                                {record.employee.employeeCode ||
                                  record.employee.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4">
                          <StatusBadge status={record.status} />
                        </td>

                        <td className="px-4 py-4 font-semibold tabular-nums text-[#35352F]">
                          {formatTime(record.checkIn?.time)}
                        </td>

                        <td className="px-4 py-4 font-semibold tabular-nums text-[#35352F]">
                          {formatTime(record.checkOut?.time)}
                        </td>

                        <td className="px-4 py-4 font-semibold tabular-nums text-[#35352F]">
                          {formatDuration(record.workedMinutes)}
                        </td>

                        <td className="px-4 py-4 tabular-nums text-[#68675F]">
                          {record.requiredWorkingMinutes == null
                            ? "—"
                            : formatDuration(record.requiredWorkingMinutes)}
                        </td>

                        <td className="px-4 py-4 text-xs font-medium capitalize text-[#68675F]">
                          {record.isSaturdayWfh
                            ? "Saturday WFH"
                            : record.mode || "—"}
                        </td>

                        <td className="px-4 py-4">
                          <CheckoutBadge
                            completed={!!record.checkOut?.timestamp}
                          />
                        </td>

                        <td className="px-4 py-4">
                          <LocationButton
                            record={record}
                            onView={setLocationRecord}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile and tablet cards */}
              <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:hidden">
                {records.map((record) => (
                  <div
                    key={record._id}
                    className="rounded-[20px] border border-[#EAE7DF] bg-white p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAECE3] text-sm font-bold text-[#65735C]">
                          {(record.employee.name || "E")
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#35352F]">
                            {record.employee.name}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-[#96948A]">
                            {record.employee.employeeCode ||
                              record.employee.email}
                          </p>
                        </div>
                      </div>

                      <StatusBadge status={record.status} />
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-4 rounded-2xl bg-[#F5F4EF] p-4">
                      <TimeValue
                        label="Check In"
                        value={formatTime(record.checkIn?.time)}
                      />
                      <TimeValue
                        label="Check Out"
                        value={formatTime(record.checkOut?.time)}
                      />
                      <TimeValue
                        label="Worked"
                        value={formatDuration(record.workedMinutes)}
                      />
                      <TimeValue
                        label="Required"
                        value={
                          record.requiredWorkingMinutes == null
                            ? "—"
                            : formatDuration(record.requiredWorkingMinutes)
                        }
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium capitalize text-[#85847C]">
                        {record.isSaturdayWfh
                          ? "Saturday WFH"
                          : record.mode || "—"}
                      </span>

                      <CheckoutBadge
                        completed={!!record.checkOut?.timestamp}
                      />
                    </div>

                    <div className="mt-3">
                      <LocationButton
                        record={record}
                        onView={setLocationRecord}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Pagination */}
          <div className="flex flex-col gap-3 border-t border-[#EBE8E0] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-xs text-[#85847C]">
              Showing {records.length} of {pagination.total || 0} records
            </p>

            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <button
                type="button"
                disabled={loading || pagination.page <= 1}
                onClick={() => loadRecords(pagination.page - 1)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E1D8] bg-white px-4 py-2 text-xs font-semibold text-[#55554D] transition hover:bg-[#F3F2EE] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={15} />
                Previous
              </button>

              <span className="text-xs font-semibold tabular-nums text-[#68675F]">
                {pagination.page || 1} / {pagination.totalPages || 1}
              </span>

              <button
                type="button"
                disabled={
                  loading ||
                  !pagination.totalPages ||
                  pagination.page >= pagination.totalPages
                }
                onClick={() => loadRecords(pagination.page + 1)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E1D8] bg-white px-4 py-2 text-xs font-semibold text-[#55554D] transition hover:bg-[#F3F2EE] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {locationRecord && (
        <LocationModal
          record={locationRecord}
          onClose={() => setLocationRecord(null)}
        />
      )}
    </div>
  );
}