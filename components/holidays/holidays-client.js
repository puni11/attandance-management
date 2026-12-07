"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  RefreshCw,
  X,
  Edit3,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  CalendarCheck,
  Clock3,
} from "lucide-react";

/* ---------- style tokens (shared with the dashboard) ---------- */

const card =
  "rounded-[24px] border border-[#EEECE5] bg-white";

const inputClass =
  "h-12 w-full rounded-[13px] border border-[#E8E5DC] bg-[#F8F7F2] px-3.5 text-sm text-[#30302A] placeholder:text-[#A09E94] outline-none transition focus:border-[#B8B3A5] focus:bg-white focus:ring-2 focus:ring-[#E8E5DC]";

const pillDark =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#252521] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#45443B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9D5C9] disabled:opacity-60";

const pillLight =
  "inline-flex items-center justify-center gap-2 rounded-full border border-[#E8E5DC] bg-white px-4 py-2.5 text-sm font-medium text-[#44433B] transition hover:bg-[#F8F7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9D5C9] disabled:opacity-50";

const HOLIDAY_TYPES = [
  { value: "national", label: "National Holiday" },
  { value: "regional", label: "Regional Holiday" },
  { value: "company", label: "Company Holiday" },
  { value: "optional", label: "Optional Holiday" },
];

const INITIAL_FORM = {
  name: "",
  date: "",
  description: "",
  type: "company",
  status: "active",
};

const TYPE_STYLES = {
  national: "bg-[#FBE9E7] text-[#B85C53]",
  regional: "bg-[#F0EAF7] text-[#79618F]",
  company: "bg-[#E8F1F5] text-[#4D7180]",
  optional: "bg-[#F8F0D9] text-[#92712C]",
};

const TYPE_DOT = {
  national: "bg-[#C97870]",
  regional: "bg-[#9A83B0]",
  company: "bg-[#7B9AA6]",
  optional: "bg-[#C5A45B]",
};

const MONTHS = [
  "January", "February", "March", "April",
  "May", "June", "July", "August",
  "September", "October", "November", "December",
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatDate(date) {
  if (!date) return "—";

  const value = new Date(`${date}T00:00:00`);

  if (Number.isNaN(value.getTime())) return date;

  return value.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getErrorMessage(data) {
  return data?.message || data?.error || "Something went wrong.";
}

function getDateKey(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export default function HolidaysClient({ role = "employee" }) {
  const canManage = ["admin", "hr"].includes(role);

  const today = new Date();

  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());

  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [showModal, setShowModal] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [selectedDate, setSelectedDate] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadHolidays = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({ year: String(year) });

      if (canManage && statusFilter !== "all") {
        params.set("status", statusFilter);
      }

      const response = await fetch(`/api/holidays?${params.toString()}`, {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(getErrorMessage(data));
      }

      setHolidays(data.holidays || []);
    } catch (err) {
      setError(err.message || "Unable to load holidays.");
    } finally {
      setLoading(false);
    }
  }, [year, canManage, statusFilter]);

  useEffect(() => {
    loadHolidays();
  }, [loadHolidays]);

  const holidayMap = useMemo(() => {
    const map = {};

    holidays.forEach((holiday) => {
      const key = holiday.dateKey || holiday.date;

      if (!map[key]) map[key] = [];
      map[key].push(holiday);
    });

    return map;
  }, [holidays]);

  const monthHolidays = useMemo(() => {
    return holidays.filter((holiday) => {
      const date = holiday.dateKey || holiday.date;
      return Number(date.slice(5, 7)) === month + 1;
    });
  }, [holidays, month]);

  const filteredHolidays = useMemo(() => {
    const query = search.trim().toLowerCase();

    return monthHolidays.filter((holiday) => {
      const matchesSearch =
        !query ||
        holiday.name?.toLowerCase().includes(query) ||
        holiday.description?.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "all" || holiday.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [monthHolidays, search, statusFilter]);

  const activeCount = holidays.filter((holiday) => holiday.status === "active").length;
  const inactiveCount = holidays.filter((holiday) => holiday.status === "inactive").length;

  const calendarDays = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    return [
      ...Array(firstDay).fill(null),
      ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
    ];
  }, [year, month]);

  function changeMonth(direction) {
    setMonth((previous) => {
      if (previous + direction < 0) {
        setYear((current) => current - 1);
        return 11;
      }

      if (previous + direction > 11) {
        setYear((current) => current + 1);
        return 0;
      }

      return previous + direction;
    });
  }

  function openAddModal(date = "") {
    setEditingHoliday(null);
    setForm({ ...INITIAL_FORM, date });
    setShowModal(true);
    setError("");
  }

  function openEditModal(holiday) {
    setEditingHoliday(holiday);

    setForm({
      name: holiday.name || "",
      date: holiday.dateKey || holiday.date || "",
      description: holiday.description || "",
      type: holiday.type || "company",
      status: holiday.status || "active",
    });

    setShowModal(true);
    setError("");
  }

  function closeModal() {
    if (saving) return;
    setShowModal(false);
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const url = editingHoliday
        ? `/api/holidays/${editingHoliday._id}`
        : "/api/holidays";

      const response = await fetch(url, {
        method: editingHoliday ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(getErrorMessage(data));
      }

      setSuccess(
        editingHoliday
          ? "Holiday updated successfully."
          : "Holiday created successfully."
      );

      setShowModal(false);
      setEditingHoliday(null);
      setForm(INITIAL_FORM);

      await loadHolidays();
    } catch (err) {
      setError(err.message || "Unable to save holiday.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(holiday) {
    const nextStatus = holiday.status === "active" ? "inactive" : "active";

    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/holidays/${holiday._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(getErrorMessage(data));
      }

      setSuccess(
        nextStatus === "active" ? "Holiday activated." : "Holiday deactivated."
      );

      await loadHolidays();
    } catch (err) {
      setError(err.message || "Unable to update holiday status.");
    }
  }

  async function deleteHoliday(holiday) {
    const confirmed = window.confirm(
      `Delete "${holiday.name}"? This holiday will be removed from the calendar.`
    );

    if (!confirmed) return;

    setDeletingId(holiday._id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/holidays/${holiday._id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(getErrorMessage(data));
      }

      setSuccess("Holiday deleted successfully.");
      await loadHolidays();
    } catch (err) {
      setError(err.message || "Unable to delete holiday.");
    } finally {
      setDeletingId(null);
    }
  }

  const selectedHolidays = (holidayMap[selectedDate] || []).filter(
    (holiday) => canManage || holiday.status === "active"
  );

  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-[#F3F2EE] p-4 sm:p-6 lg:p-8">
<div className="mx-auto max-w-[1500px] space-y-5">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h1 className="text-3xl font-medium tracking-tight text-[#252521] sm:text-[40px]">
              Holiday Calendar
            </h1>
            <p className="mt-1.5 text-sm text-[#85847C]">
              View company holidays and plan your time off in advance.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button onClick={loadHolidays} disabled={loading} className={pillLight}>
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>

            {canManage && (
              <button onClick={() => openAddModal()} className={pillDark}>
                <Plus size={16} />
                Add holiday
              </button>
            )}
          </div>
        </div>

        {/* Notifications */}
        {error && !showModal && (
          <Alert type="error" message={error} onClose={() => setError("")} />
        )}

        {success && (
          <Alert type="success" message={success} onClose={() => setSuccess("")} />
        )}

        {/* Summary */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <SummaryCard
            title="Total holidays"
            value={holidays.length}
            subtitle={`Listed for ${year}`}
            icon={CalendarDays}
            tone="sage"
          />
          <SummaryCard
            title="Active holidays"
            value={activeCount}
            subtitle="Included in leave calculations"
            icon={CalendarCheck}
            tone="mint"
          />
          <SummaryCard
            title="Inactive holidays"
            value={inactiveCount}
            subtitle="Not included in leave calculations"
            icon={Clock3}
            tone="lavender"
          />
        </div>

        {/* Calendar and side panel */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          {/* Calendar */}
          <section className={`${card} p-5 xl:col-span-2`}>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-medium tracking-tight text-[#252521]">
                  {MONTHS[month]} {year}
                </h2>
                <p className="mt-1 text-xs text-[#85847C]">
                  Select a date to see holiday details
                </p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  aria-label="Select year"
                  className="h-10 rounded-full border border-transparent bg-[#F0EFE9] px-4 text-sm font-medium text-[#393830] outline-none transition focus:border-[#B8C78D] focus:bg-white focus:ring-4 focus:ring-[#E6EDCF]"
                >
                  {Array.from({ length: 11 }, (_, index) => {
                    const optionYear = today.getFullYear() - 5 + index;

                    return (
                      <option key={optionYear} value={optionYear}>
                        {optionYear}
                      </option>
                    );
                  })}
                </select>

                <button
                  onClick={() => changeMonth(-1)}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F0EFE9] text-[#55544C] transition hover:bg-[#EEF3DF] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#DCE8B9]"
                  aria-label="Previous month"
                >
                  <ChevronLeft size={18} />
                </button>

                <button
                  onClick={() => changeMonth(1)}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[#252521] text-white transition hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#DCE8B9]"
                  aria-label="Next month"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="py-2.5 text-center text-[11px] font-semibold uppercase tracking-[0.08em] text-[#96948A]"
                >
                  {day}
                </div>
              ))}

              {calendarDays.map((day, index) => {
                if (!day) {
                  return <div key={`empty-${index}`} />;
                }

                const dateKey = getDateKey(year, month, day);
                const dayHolidays = holidayMap[dateKey] || [];

                const visibleHolidays = dayHolidays.filter(
                  (holiday) => canManage || holiday.status === "active"
                );

                const isToday =
                  today.getFullYear() === year &&
                  today.getMonth() === month &&
                  today.getDate() === day;

                const isSelected = selectedDate === dateKey;

                return (
                  <button
                    key={dateKey}
                    onClick={() => setSelectedDate(dateKey)}
                    aria-label={`${day} ${MONTHS[month]} ${year}${
                      visibleHolidays.length ? `, ${visibleHolidays.length} holiday(s)` : ""
                    }`}
                    aria-pressed={isSelected}
                    className={`relative flex min-h-[72px] flex-col items-center rounded-[15px] border border-transparent p-1.5 transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#DCE8B9] sm:min-h-[100px] sm:p-2 ${
                      isSelected
                        ? "bg-[#EAF0D9] ring-2 ring-[#B8C78D]"
                        : visibleHolidays.length > 0
                          ? "bg-[#F8F7F2] hover:bg-[#F0F3E7]"
                          : "hover:bg-[#F0EFE9]"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium tabular-nums ${
                        isToday ? "bg-[#252521] text-white" : "text-[#393830]"
                      }`}
                    >
                      {day}
                    </span>

                    <div className="mt-1 flex w-full flex-col items-center gap-1">
                      {visibleHolidays.slice(0, 2).map((holiday) => (
                        <span
                          key={holiday._id}
                          className={`hidden w-full truncate rounded-full px-1.5 py-0.5 text-center text-[10px] font-medium sm:block ${
                            TYPE_STYLES[holiday.type] || TYPE_STYLES.company
                          }`}
                          title={holiday.name}
                        >
                          {holiday.name}
                        </span>
                      ))}

                      {visibleHolidays.length > 0 && (
                        <div className="flex items-center gap-1 sm:hidden">
                          {visibleHolidays.slice(0, 3).map((holiday) => (
                            <span
                              key={holiday._id}
                              className={`h-1.5 w-1.5 rounded-full ${
                                TYPE_DOT[holiday.type] || TYPE_DOT.company
                              }`}
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    {visibleHolidays.length > 2 && (
                      <span className="mt-1 hidden text-[10px] text-[#85847C] sm:block">
                        +{visibleHolidays.length - 2} more
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-[#EEECE5] pt-4">
              {HOLIDAY_TYPES.map((type) => (
                <div
                  key={type.value}
                  className="flex items-center gap-2 text-xs text-[#85847C]"
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${TYPE_DOT[type.value]}`} />
                  {type.label}
                </div>
              ))}
            </div>
          </section>

          {/* Selected date details */}
          <section className={`${card} p-5`}>
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2 className="text-sm font-medium text-[#252521]">Selected Date</h2>
                <p className="mt-1 text-xs text-[#85847C]">Holiday details</p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#DCE8B9] text-[#252521]">
                <CalendarDays size={17} />
              </div>
            </div>

            {selectedDate ? (
              <>
                <p className="mb-4 text-3xl font-medium tracking-tight text-[#252521]">
                  {formatDate(selectedDate)}
                </p>

                {selectedHolidays.length === 0 ? (
                  <div className="rounded-[18px] border border-[#EEECE5] bg-[#F8F7F2] p-5 text-center">
                    <CalendarDays size={26} className="mx-auto text-[#C6C3B9]" />
                    <p className="mt-3 text-sm font-medium text-[#55544C]">
                      No holiday scheduled
                    </p>
                    <p className="mt-1 text-xs text-[#85847C]">
                      No holiday is listed for this date.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedHolidays.map((holiday) => (
                      <HolidayDetail
                        key={holiday._id}
                        holiday={holiday}
                        canManage={canManage}
                        onEdit={openEditModal}
                        onToggle={toggleStatus}
                        onDelete={deleteHoliday}
                        deletingId={deletingId}
                      />
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-[18px] border border-[#EEECE5] bg-[#F8F7F2] p-7 text-center">
                <CalendarDays size={28} className="mx-auto text-[#C6C3B9]" />
                <p className="mt-3 text-sm font-medium text-[#55544C]">Select a date</p>
                <p className="mt-1 text-xs text-[#85847C]">
                  Click any calendar date to view details.
                </p>
              </div>
            )}

            {canManage && selectedDate && (
              <button
                onClick={() => openAddModal(selectedDate)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#252521] py-3 text-sm font-semibold text-white transition hover:bg-[#45443B] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#DCE8B9]"
              >
                <Plus size={16} />
                Add holiday on this date
              </button>
            )}
          </section>
        </div>

        {/* Holiday list */}
        <section className={`${card} overflow-hidden`}>
          <div className="flex flex-col justify-between gap-4 border-b border-[#EEECE5] p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="text-sm font-medium text-[#252521]">
                {MONTHS[month]} Holidays
              </h2>
              <p className="mt-1 text-xs text-[#85847C]">
                {filteredHolidays.length} holidays found
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#96948A]"
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search holidays"
                  aria-label="Search holidays"
                  className={`${inputClass} pl-10 sm:w-56`}
                />
              </div>

              {canManage && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter by status"
                  className={`${inputClass} sm:w-auto`}
                >
                  <option value="all">All statuses</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              )}
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-3 p-14 text-sm text-[#85847C]">
              <Loader2 size={20} className="animate-spin" />
              Loading holidays...
            </div>
          ) : filteredHolidays.length === 0 ? (
            <div className="p-14 text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#EEF3DF] text-[#393830]">
                <CalendarCheck size={24} />
              </div>
              <p className="font-medium text-[#252521]">No holidays found</p>
              <p className="mt-1.5 text-sm text-[#85847C]">
                There are no holidays matching your search.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto px-5 pb-3">
              <table className="w-full min-w-[750px] text-left">
                <thead className="text-xs text-[#96948A]">
                  <tr>
                    <th className="pb-3 pr-4 font-normal">Holiday</th>
                    <th className="pb-3 pr-4 font-normal">Date</th>
                    <th className="pb-3 pr-4 font-normal">Type</th>
                    <th className="pb-3 pr-4 font-normal">Status</th>
                    {canManage && (
                      <th className="pb-3 text-right font-normal">Actions</th>
                    )}
                  </tr>
                </thead>

                <tbody>
                  {filteredHolidays.map((holiday) => (
                    <tr
                      key={holiday._id}
                      className="border-t border-[#EEECE5] transition hover:bg-[#FAF9F6]"
                    >
                      <td className="py-4 pr-4">
                        <p className="text-sm font-medium text-[#252521]">
                          {holiday.name}
                        </p>
                        <p className="mt-1 max-w-xs truncate text-xs text-[#96948A]">
                          {holiday.description || "No description"}
                        </p>
                      </td>

                      <td className="py-4 pr-4 text-sm text-[#66655D]">
                        {formatDate(holiday.dateKey || holiday.date)}
                      </td>

                      <td className="py-4 pr-4">
                        <TypeBadge type={holiday.type} />
                      </td>

                      <td className="py-4 pr-4">
                        <StatusBadge status={holiday.status} />
                      </td>

                      {canManage && (
                        <td className="py-4">
                          <div className="flex justify-end gap-1">
                            <IconAction
                              title="Edit holiday"
                              onClick={() => openEditModal(holiday)}
                            >
                              <Edit3 size={15} />
                            </IconAction>

                            <IconAction
                              title={
                                holiday.status === "active" ? "Deactivate" : "Activate"
                              }
                              onClick={() => toggleStatus(holiday)}
                            >
                              {holiday.status === "active" ? (
                                <X size={15} />
                              ) : (
                                <CheckCircle2 size={15} />
                              )}
                            </IconAction>

                            <IconAction
                              title="Delete holiday"
                              danger
                              disabled={deletingId === holiday._id}
                              onClick={() => deleteHoliday(holiday)}
                            >
                              {deletingId === holiday._id ? (
                                <Loader2 size={15} className="animate-spin" />
                              ) : (
                                <Trash2 size={15} />
                              )}
                            </IconAction>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="h-3" />
        </section>
      </div>

      {/* Add/Edit modal (portal so it sits above the app shell) */}
      {showModal &&
        canManage &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#252521]/45 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeModal();
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={editingHoliday ? "Edit holiday" : "Add new holiday"}
              className="my-auto w-full max-w-xl overflow-hidden rounded-[24px] border border-[#EEECE5] bg-white shadow-[0_24px_70px_rgba(35,35,28,0.18)]"
            >
              <div className="flex items-center justify-between px-6 py-5">
                <div>
                  <h2 className="text-lg font-medium text-[#252521]">
                    {editingHoliday ? "Edit holiday" : "Add new holiday"}
                  </h2>
                  <p className="mt-1 text-xs text-[#85847C]">
                    Add the holiday details to the company calendar.
                  </p>
                </div>

                <button
                  onClick={closeModal}
                  aria-label="Close"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F0EFE9] text-[#66655D] transition hover:bg-slate-200"
                >
                  <X size={17} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5 px-6 pb-6 pt-1">
                {error && (
                  <div
                    role="alert"
                    className="rounded-2xl bg-red-50 p-3 text-sm text-red-700"
                  >
                    {error}
                  </div>
                )}

                <Field label="Holiday name" required>
                  <input
                    required
                    minLength={2}
                    maxLength={100}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Diwali"
                    className={inputClass}
                  />
                </Field>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Holiday date" required>
                    <input
                      type="date"
                      required
                      value={form.date}
                      onChange={(e) => setForm({ ...form, date: e.target.value })}
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Status">
                    <select
                      value={form.status}
                      onChange={(e) => setForm({ ...form, status: e.target.value })}
                      className={inputClass}
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </Field>
                </div>

                <Field label="Holiday type" required>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className={inputClass}
                  >
                    {HOLIDAY_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Description">
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    placeholder="Add holiday information..."
                    className="w-full resize-none rounded-xl border border-transparent bg-[#F0EFE9] px-3.5 py-3 text-sm text-[#252521] placeholder:text-[#96948A] outline-none transition focus:border-[#B8C78D] focus:bg-white focus:ring-4 focus:ring-[#E6EDCF]"
                  />
                </Field>

                <div className="flex flex-col-reverse gap-3 border-t border-[#EEECE5] pt-5 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={saving}
                    className="rounded-full bg-[#F0EFE9] px-5 py-2.5 text-sm font-medium text-[#55544C] transition hover:bg-slate-200"
                  >
                    Cancel
                  </button>

                  <button type="submit" disabled={saving} className={pillDark}>
                    {saving ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <CheckCircle2 size={16} />
                    )}
                    {saving
                      ? "Saving..."
                      : editingHoliday
                        ? "Update holiday"
                        : "Create holiday"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

function Field({ label, required = false, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm text-[#66655D]">
        {label}
        {required && <span className="ml-1 text-[#B85C53]">*</span>}
      </label>
      {children}
    </div>
  );
}

function SummaryCard({ title, value, subtitle, icon: Icon, tone = "sage" }) {
  const tones = {
    sage: "border-[#E4EBD4] bg-[#EEF3DF]",
    mint: "border-[#DCEBE1] bg-[#E8F2EB]",
    lavender: "border-[#E8E0F1] bg-[#F0EAF7]",
    peach: "border-[#F0E1D5] bg-[#F8EDE3]",
  };

  return (
    <div className={`rounded-[22px] border p-5 ${tones[tone] || tones.sage}`}>
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-[#66655D]">{title}</p>
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/75 text-[#55544C]">
          <Icon size={17} />
        </div>
      </div>
      <p className="mt-3 text-[34px] font-medium tabular-nums tracking-tight text-[#252521]">
        {value}
      </p>
      <p className="mt-1.5 text-xs text-[#77766E]">{subtitle}</p>
    </div>
  );
}

function TypeBadge({ type }) {
  const label =
    HOLIDAY_TYPES.find((item) => item.value === type)?.label || "Company Holiday";

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
        TYPE_STYLES[type] || TYPE_STYLES.company
      }`}
    >
      {label}
    </span>
  );
}

function StatusBadge({ status }) {
  const active = status === "active";

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
        active ? "bg-[#EEF3DF] text-[#596B36]" : "bg-[#F0EFE9] text-[#77766E]"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${active ? "bg-lime-600" : "bg-slate-400"}`}
      />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

function IconAction({ children, title, onClick, danger = false, disabled = false }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      disabled={disabled}
      className={`flex h-9 w-9 items-center justify-center rounded-full transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#DCE8B9] disabled:opacity-50 ${
        danger
          ? "text-[#B85C53] hover:bg-[#FBEFEC]"
          : "text-[#77766E] hover:bg-[#F0EFE9] hover:text-[#252521]"
      }`}
    >
      {children}
    </button>
  );
}

function HolidayDetail({
  holiday,
  canManage,
  onEdit,
  onToggle,
  onDelete,
  deletingId,
}) {
  return (
    <div className="rounded-[18px] border border-[#EEECE5] bg-[#F8F7F2] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-[#252521]">{holiday.name}</p>
          <p className="mt-1 text-xs text-[#85847C]">
            {holiday.description || "No description"}
          </p>
        </div>
        <TypeBadge type={holiday.type} />
      </div>

      <div className="mt-3 flex items-center justify-between">
        <StatusBadge status={holiday.status} />

        {canManage && (
          <div className="flex gap-1">
            <IconAction title="Edit" onClick={() => onEdit(holiday)}>
              <Edit3 size={15} />
            </IconAction>

            <IconAction title="Change status" onClick={() => onToggle(holiday)}>
              <CheckCircle2 size={15} />
            </IconAction>

            <IconAction
              title="Delete"
              danger
              disabled={deletingId === holiday._id}
              onClick={() => onDelete(holiday)}
            >
              {deletingId === holiday._id ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Trash2 size={15} />
              )}
            </IconAction>
          </div>
        )}
      </div>
    </div>
  );
}

function Alert({ type, message, onClose }) {
  const success = type === "success";

  return (
    <div
      role={success ? "status" : "alert"}
      className={`flex items-center gap-3 rounded-2xl p-4 text-sm ${
        success ? "bg-[#EEF3DF] text-[#596B36]" : "bg-[#FBEFEC] text-[#B85C53]"
      }`}
    >
      {success ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
      {message}
      <button onClick={onClose} className="ml-auto" aria-label="Dismiss notification">
        <X size={16} />
      </button>
    </div>
  );
}