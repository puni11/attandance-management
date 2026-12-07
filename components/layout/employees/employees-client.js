"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Users,
  Building2,
  Pencil,
  Trash2,
  X,
  Loader2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Clock3,
} from "lucide-react";

const PAGE_SIZE = 10;

/* ---------- style tokens (shared with the dashboard) ---------- */

const card =
  "rounded-[24px] border border-[#EEECE5] bg-white";

const inputClass =
  "h-11 w-full rounded-[13px] border border-[#E8E5DC] bg-[#F8F7F2] px-3.5 text-sm text-[#35352F] placeholder:text-[#A5A298] outline-none transition focus:border-[#B8B3A5] focus:bg-white focus:ring-2 focus:ring-[#E8E5DC]";

const pillDark =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#252521] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#45443B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9D6CA] disabled:opacity-60";

const pillLight =
  "inline-flex items-center justify-center gap-2 rounded-full border border-[#E8E5DC] bg-white px-4 py-2.5 text-sm font-medium text-[#55544D] transition hover:bg-[#F8F7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8E5DC] disabled:opacity-40";

const defaultSchedule = {
  officeStartTime: "09:00",
  officeEndTime: "18:00",
  latestCheckIn: "11:00",
  gracePeriodMinutes: 30,
  requiredWorkingMinutes: 480,
  lateArrivalRequiredMinutes: 510,
  saturday: {
    enabled: false,
    mode: "wfh",
    requiredWorkingMinutes: 360,
  },
};

const initialForm = {
  name: "",
  email: "",
  password: "",
  employeeCode: "",
  role: "employee",
  phone: "",
  departmentId: "",
  reportingManagerId: "",
  joiningDate: new Date().toISOString().slice(0, 10),
  ...defaultSchedule,
};

function idOf(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return value.toString();
}

function messageOf(data, fallback) {
  return data?.message || data?.error || fallback;
}

function dateForInput(value) {
  if (!value) return "";
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toISOString().slice(0, 10);
}

function minutesToHours(minutes) {
  const value = Number(minutes || 0);
  return `${Math.floor(value / 60)}h ${value % 60}m`;
}

function getEmployeeDepartment(employee) {
  return (
    employee.department?.name ||
    employee.departmentName ||
    "Not assigned"
  );
}

function getEmployeeManager(employee) {
  return (
    employee.reportingManager?.name ||
    employee.reportingManagerName ||
    "Not assigned"
  );
}

function normalizeEmployee(employee) {
  const schedule = employee.workSchedule || {};

  return {
    name: employee.name || "",
    email: employee.email || "",
    password: "",
    employeeCode: employee.employeeCode || "",
    role: employee.role || "employee",
    phone: employee.phone || "",
    departmentId: idOf(
      employee.departmentId || employee.department?._id
    ),
    reportingManagerId: idOf(
      employee.reportingManagerId ||
      employee.reportingManager?._id
    ),
    joiningDate: dateForInput(employee.joiningDate),

    officeStartTime: schedule.officeStartTime || "09:00",
    officeEndTime: schedule.officeEndTime || "18:00",
    latestCheckIn: schedule.latestCheckIn || "11:00",
    gracePeriodMinutes: schedule.gracePeriodMinutes ?? 30,
    requiredWorkingMinutes: schedule.requiredWorkingMinutes ?? 480,
    lateArrivalRequiredMinutes:
      schedule.lateArrivalRequiredMinutes ?? 510,

    saturday: {
      enabled: schedule.saturday?.enabled ?? false,
      mode: "wfh",
      requiredWorkingMinutes:
        schedule.saturday?.requiredWorkingMinutes ?? 360,
    },
  };
}

export default function EmployeesClient() {
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [managers, setManagers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("active");

  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [form, setForm] = useState(initialForm);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
      });

      if (search.trim()) params.set("search", search.trim());
      if (roleFilter !== "all") params.set("role", roleFilter);
      if (statusFilter !== "all") params.set("status", statusFilter);

      const response = await fetch(
        `/api/employees?${params.toString()}`,
        { cache: "no-store" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(messageOf(data, "Unable to load employees."));
      }

      setEmployees(data.employees || []);
      setPagination(
        data.pagination || {
          page,
          limit: PAGE_SIZE,
          total: (data.employees || []).length,
          totalPages: 1,
        }
      );
    } catch (err) {
      setError(err.message || "Unable to load employees.");
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, statusFilter]);

  const fetchOptions = useCallback(async () => {
    try {
      const [departmentResponse, managerResponse] = await Promise.all([
        fetch("/api/departments", { cache: "no-store" }),
        fetch(
          "/api/employees?role=manager&status=active&page=1&limit=100",
          { cache: "no-store" }
        ),
      ]);

      const departmentData = await departmentResponse.json();
      const managerData = await managerResponse.json();

      if (departmentResponse.ok) {
        setDepartments(
          departmentData.departments ||
          departmentData.data?.departments ||
          (Array.isArray(departmentData) ? departmentData : [])
        );
      }

      if (managerResponse.ok) {
        setManagers(managerData.employees || []);
      }
    } catch (err) {
      console.error("Unable to load employee form options:", err);
    }
  }, []);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  useEffect(() => {
    fetchOptions();
  }, [fetchOptions]);

  const activeCount = useMemo(
    () => employees.filter((employee) => employee.status === "active").length,
    [employees]
  );

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateSaturday(field, value) {
    setForm((current) => ({
      ...current,
      saturday: { ...current.saturday, [field]: value },
    }));
  }

  function openCreateModal() {
    setEditingEmployee(null);
    setForm({
      ...initialForm,
      joiningDate: new Date().toISOString().slice(0, 10),
      saturday: { ...defaultSchedule.saturday },
    });
    setError("");
    setModalOpen(true);
  }

  function openEditModal(employee) {
    setEditingEmployee(employee);
    setForm(normalizeEmployee(employee));
    setError("");
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditingEmployee(null);
    setForm(initialForm);
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (
      !form.name.trim() ||
      !form.email.trim() ||
      !form.employeeCode.trim() ||
      !form.joiningDate
    ) {
      setError("Please complete all required fields.");
      return;
    }

    if (!editingEmployee && form.password.length < 12) {
      setError("Password must contain at least 12 characters.");
      return;
    }

    if (form.officeStartTime >= form.officeEndTime) {
      setError("Office end time must be later than office start time.");
      return;
    }

    if (
      Number(form.lateArrivalRequiredMinutes) <
      Number(form.requiredWorkingMinutes)
    ) {
      setError(
        "Late-arrival required working time cannot be less than normal working time."
      );
      return;
    }

    setSaving(true);

    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        employeeCode: form.employeeCode.trim().toUpperCase(),
        role: form.role,
        phone: form.phone.trim(),
        departmentId: form.departmentId || null,
        reportingManagerId: form.reportingManagerId || null,
        joiningDate: form.joiningDate,

        workSchedule: {
          officeStartTime: form.officeStartTime,
          officeEndTime: form.officeEndTime,
          latestCheckIn: form.latestCheckIn,
          gracePeriodMinutes: Number(form.gracePeriodMinutes),
          requiredWorkingMinutes: Number(form.requiredWorkingMinutes),
          lateArrivalRequiredMinutes: Number(
            form.lateArrivalRequiredMinutes
          ),
          saturday: {
            enabled: Boolean(form.saturday.enabled),
            mode: "wfh",
            requiredWorkingMinutes: Number(
              form.saturday.requiredWorkingMinutes
            ),
          },
        },
      };

      if (form.password.trim()) {
        payload.password = form.password;
      }

      const isEditing = Boolean(editingEmployee);

      const url = isEditing
        ? `/api/employees/${idOf(editingEmployee._id)}`
        : "/api/employees";

      const response = await fetch(url, {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(messageOf(data, "Unable to save employee."));
      }

      setModalOpen(false);
      setEditingEmployee(null);

      setSuccess(
        isEditing
          ? "Employee updated successfully."
          : "Employee created successfully."
      );

      await fetchEmployees();
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(employee) {
    const confirmed = window.confirm(
      `Deactivate ${employee.name}? They will no longer be able to access the system.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/employees/${idOf(employee._id)}`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(messageOf(data, "Unable to deactivate employee."));
      }

      setSuccess("Employee deactivated successfully.");
      await fetchEmployees();
    } catch (err) {
      setError(err.message || "Unable to deactivate employee.");
    }
  }

  function changePage(nextPage) {
    if (nextPage < 1 || nextPage > (pagination.totalPages || 1)) {
      return;
    }

    setPage(nextPage);
  }

  return (
    <div className="relative isolate overflow-hidden rounded-[28px] bg-[#F3F2EE] p-4 sm:p-6 lg:p-8">
      {/* pastel glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -right-24 -top-32 h-[400px] w-[540px] rounded-full bg-gradient-to-br from-[#F4E9DD] via-[#F1EDE2] to-[#E7EEE5] opacity-70 blur-3xl" />
        <div className="absolute -left-24 bottom-0 h-[300px] w-[420px] rounded-full bg-[#E8ECDD] opacity-70 blur-3xl" />
      </div>

      <div className="space-y-5">
        {/* Heading */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h1 className="text-3xl font-medium tracking-tight text-[#252521] sm:text-[40px]">
              Employees
            </h1>
            <p className="mt-2 text-sm leading-6 text-[#85847C]">
              Manage employee records, roles, departments and work schedules.
            </p>
          </div>

          <button onClick={openCreateModal} className={pillDark}>
            <Plus size={16} />
            Add employee
          </button>
        </div>

        {/* Alerts */}
        {error && !modalOpen && (
          <Alert type="error" message={error} onClose={() => setError("")} />
        )}

        {success && (
          <Alert
            type="success"
            message={success}
            onClose={() => setSuccess("")}
          />
        )}

        {/* Stats */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label="Employees in this view"
            value={pagination.total || 0}
            icon={Users}
          />
          <StatCard
            label="Active on this page"
            value={activeCount}
            icon={CheckCircle2}
            tone="mint"
          />
          <StatCard
            label="Departments"
            value={departments.length}
            icon={Building2}
          />
        </div>

        {/* Employee list */}
        <div className={`${card} overflow-hidden`}>
          <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#33332D]">
                All Employees
              </h2>
              <p className="mt-1 text-xs text-[#929087]">
                {pagination.total || 0} employee(s) found
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A5A298]"
                />
                <input
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Search name, email or code"
                  aria-label="Search employees"
                  className={`${inputClass} pl-10 sm:w-64`}
                />
              </div>

              <select
                value={roleFilter}
                onChange={(event) => {
                  setRoleFilter(event.target.value);
                  setPage(1);
                }}
                aria-label="Filter by role"
                className={`${inputClass} sm:w-auto`}
              >
                <option value="all">All roles</option>
                <option value="employee">Employee</option>
                <option value="manager">Manager</option>
                <option value="hr">HR</option>
              </select>

              <select
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
                aria-label="Filter by status"
                className={`${inputClass} sm:w-auto`}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="all">All statuses</option>
              </select>

              <button
                onClick={fetchEmployees}
                disabled={loading}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#252521] px-5 text-sm font-semibold text-white transition hover:bg-[#45443B] disabled:opacity-50"
              >
                <RefreshCw
                  size={15}
                  className={loading ? "animate-spin" : ""}
                />
                Refresh
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-[#85847C]">
              <Loader2 size={20} className="animate-spin" />
              Loading employees...
            </div>
          ) : employees.length === 0 ? (
            <div className="flex min-h-64 flex-col items-center justify-center px-4 text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#E7EED7]">
                <Users size={24} className="text-slate-800" />
              </div>
              <h3 className="font-medium text-[#252521]">
                No employees found
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#85847C]">
                Try changing your filters or add a new employee.
              </p>
              <button onClick={openCreateModal} className={`${pillDark} mt-4`}>
                <Plus size={16} />
                Add employee
              </button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto px-5">
                <table className="w-full min-w-[900px] text-left">
                  <thead className="text-xs text-[#A5A298]">
                    <tr>
                      <th className="pb-3 pr-4 font-normal">Employee</th>
                      <th className="pb-3 pr-4 font-normal">Role</th>
                      <th className="pb-3 pr-4 font-normal">Department</th>
                      <th className="pb-3 pr-4 font-normal">Reporting manager</th>
                      <th className="pb-3 pr-4 font-normal">Work timing</th>
                      <th className="pb-3 pr-4 font-normal">Status</th>
                      <th className="pb-3 text-right font-normal">Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {employees.map((employee) => (
                      <tr
                        key={idOf(employee._id)}
                        className="border-t border-[#EEECE5] transition hover:bg-[#FAF9F6]"
                      >
                        <td className="py-3.5 pr-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-medium text-white">
                              {(employee.name || "E")
                                .split(" ")
                                .map((part) => part[0])
                                .slice(0, 2)
                                .join("")
                                .toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#33332D]">
                                {employee.name}
                              </p>
                              <p className="truncate text-xs text-[#A5A298]">
                                {employee.employeeCode} · {employee.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 pr-4">
                          <RoleBadge role={employee.role} />
                        </td>

                        <td className="py-3.5 pr-4 text-sm text-[#66655D]">
                          {getEmployeeDepartment(employee)}
                        </td>

                        <td className="py-3.5 pr-4 text-sm text-[#66655D]">
                          {getEmployeeManager(employee)}
                        </td>

                        <td className="py-3.5 pr-4">
                          <div className="flex items-center gap-1.5 text-sm text-[#55544D]">
                            <Clock3 size={14} className="text-[#A5A298]" />
                            {employee.workSchedule?.officeStartTime || "09:00"}
                            {" – "}
                            {employee.workSchedule?.officeEndTime || "18:00"}
                          </div>
                          <p className="mt-1 text-xs text-[#A5A298]">
                            Cutoff: {employee.workSchedule?.latestCheckIn || "11:00"}
                          </p>
                        </td>

                        <td className="py-3.5 pr-4">
                          <StatusBadge status={employee.status} />
                        </td>

                        <td className="py-3.5">
                          <div className="flex justify-end gap-1">
                            <ActionButton
                              title="Edit employee"
                              onClick={() => openEditModal(employee)}
                            >
                              <Pencil size={16} />
                            </ActionButton>

                            {employee.status === "active" && (
                              <ActionButton
                                title="Deactivate employee"
                                danger
                                onClick={() => handleDeactivate(employee)}
                              >
                                <Trash2 size={16} />
                              </ActionButton>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex flex-col gap-3 border-t border-[#EEECE5] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-[#85847C]">
                  Page {pagination.page || page} of{" "}
                  {Math.max(1, pagination.totalPages || 1)}
                  {" · "}
                  {pagination.total || 0} total employees
                </p>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => changePage(page - 1)}
                    disabled={page <= 1 || loading}
                    className={pillLight}
                  >
                    <ChevronLeft size={15} />
                    Previous
                  </button>

                  <button
                    onClick={() => changePage(page + 1)}
                    disabled={page >= (pagination.totalPages || 1) || loading}
                    className={pillDark}
                  >
                    Next
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Create / Edit modal */}
      {modalOpen && (
        <EmployeeModal
          title={editingEmployee ? "Edit Employee" : "Add Employee"}
          form={form}
          departments={departments}
          managers={managers}
          saving={saving}
          editing={Boolean(editingEmployee)}
          error={error}
          onClose={closeModal}
          onSubmit={handleSubmit}
          onChange={updateField}
          onSaturdayChange={updateSaturday}
        />
      )}
    </div>
  );
}

function EmployeeModal({
  title,
  form,
  departments,
  managers,
  saving,
  editing,
  error,
  onClose,
  onSubmit,
  onChange,
  onSaturdayChange,
}) {
  return (
    <div
      className="fixed inset-0 z-[999] flex items-center justify-center bg-[#252521]/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-[26px] border border-[#EEECE5] bg-white shadow-[0_24px_70px_rgba(37,37,33,0.18)]"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#EEECE5] bg-white/95 px-6 py-5 backdrop-blur">
          <div>
            <h2 className="text-lg font-medium text-[#252521]">{title}</h2>
            <p className="mt-1 text-xs text-[#929087]">
              Employee details and individual attendance schedule
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F0EFE9] text-[#66655D] transition hover:bg-[#E8E6DE]"
            aria-label="Close"
          >
            <X size={17} />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-7 px-6 pb-6 pt-2">
          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-[#F0D8D2] bg-[#FBF0ED] p-3 text-sm text-[#A34D40]"
            >
              {error}
            </div>
          )}

          <FormSection title="Basic information">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Full name" required>
                <input
                  value={form.name}
                  onChange={(e) => onChange("name", e.target.value)}
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="Employee full name"
                  className={inputClass}
                />
              </Field>

              <Field label="Employee code" required>
                <input
                  value={form.employeeCode}
                  onChange={(e) =>
                    onChange("employeeCode", e.target.value.toUpperCase())
                  }
                  required
                  minLength={2}
                  maxLength={30}
                  placeholder="EMP-001"
                  className={inputClass}
                />
              </Field>

              <Field label="Email address" required>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => onChange("email", e.target.value)}
                  required
                  maxLength={254}
                  placeholder="employee@company.com"
                  className={inputClass}
                />
              </Field>

              <Field
                label={editing ? "New password (optional)" : "Password"}
                required={!editing}
              >
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => onChange("password", e.target.value)}
                  required={!editing}
                  minLength={editing ? undefined : 12}
                  maxLength={128}
                  autoComplete="new-password"
                  placeholder={
                    editing
                      ? "Leave blank to keep current password"
                      : "Minimum 12 characters"
                  }
                  className={inputClass}
                />
              </Field>

              <Field label="Phone number">
                <input
                  value={form.phone}
                  onChange={(e) => onChange("phone", e.target.value)}
                  placeholder="Phone number"
                  className={inputClass}
                />
              </Field>

              <Field label="Joining date" required>
                <input
                  type="date"
                  value={form.joiningDate}
                  onChange={(e) => onChange("joiningDate", e.target.value)}
                  required
                  className={inputClass}
                />
              </Field>

              <Field label="Role" required>
                <select
                  value={form.role}
                  onChange={(e) => onChange("role", e.target.value)}
                  className={inputClass}
                >
                  <option value="employee">Employee</option>
                  <option value="manager">Manager</option>
                  <option value="hr">HR</option>
                </select>
              </Field>

              <Field label="Department">
                <select
                  value={form.departmentId}
                  onChange={(e) => onChange("departmentId", e.target.value)}
                  className={inputClass}
                >
                  <option value="">No department</option>
                  {departments
                    .filter((department) => department.status === "active")
                    .map((department) => (
                      <option
                        key={idOf(department._id)}
                        value={idOf(department._id)}
                      >
                        {department.name} ({department.code})
                      </option>
                    ))}
                </select>
              </Field>

              <Field label="Reporting manager">
                <select
                  value={form.reportingManagerId}
                  onChange={(e) =>
                    onChange("reportingManagerId", e.target.value)
                  }
                  className={inputClass}
                >
                  <option value="">No reporting manager</option>
                  {managers
                    .filter(
                      (manager) =>
                        manager._id !== undefined &&
                        idOf(manager._id) !== idOf(form._id)
                    )
                    .map((manager) => (
                      <option
                        key={idOf(manager._id)}
                        value={idOf(manager._id)}
                      >
                        {manager.name} ({manager.employeeCode})
                      </option>
                    ))}
                </select>
              </Field>
            </div>
          </FormSection>

          <FormSection title="Individual office schedule">
            <p className="mb-4 text-xs text-[#929087]">
              These values control this employee's normal office timing and
              late-arrival attendance rules.
            </p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Office start time" required>
                <input
                  type="time"
                  value={form.officeStartTime}
                  onChange={(e) => onChange("officeStartTime", e.target.value)}
                  required
                  className={inputClass}
                />
              </Field>

              <Field label="Office end time" required>
                <input
                  type="time"
                  value={form.officeEndTime}
                  onChange={(e) => onChange("officeEndTime", e.target.value)}
                  required
                  className={inputClass}
                />
              </Field>

              <Field label="Latest check-in cutoff" required>
                <input
                  type="time"
                  value={form.latestCheckIn}
                  onChange={(e) => onChange("latestCheckIn", e.target.value)}
                  required
                  className={inputClass}
                />
              </Field>

              <Field label="Grace period (minutes)" required>
                <input
                  type="number"
                  min="0"
                  max="180"
                  value={form.gracePeriodMinutes}
                  onChange={(e) =>
                    onChange("gracePeriodMinutes", e.target.value)
                  }
                  required
                  className={inputClass}
                />
              </Field>

              <Field label="Normal working time (minutes)" required>
                <input
                  type="number"
                  min="1"
                  value={form.requiredWorkingMinutes}
                  onChange={(e) =>
                    onChange("requiredWorkingMinutes", e.target.value)
                  }
                  required
                  className={inputClass}
                />
                <p className="mt-1.5 text-xs text-[#A5A298]">
                  Current value: {minutesToHours(form.requiredWorkingMinutes)}
                </p>
              </Field>

              <Field label="Approved late arrival working time (minutes)" required>
                <input
                  type="number"
                  min="1"
                  value={form.lateArrivalRequiredMinutes}
                  onChange={(e) =>
                    onChange("lateArrivalRequiredMinutes", e.target.value)
                  }
                  required
                  className={inputClass}
                />
                <p className="mt-1.5 text-xs text-[#A5A298]">
                  Current value: {minutesToHours(form.lateArrivalRequiredMinutes)}
                </p>
              </Field>
            </div>
          </FormSection>

          <FormSection title="Saturday work from home">
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-[#F8F7F2] p-4 transition hover:bg-[#F6F7F0]">
              <input
                type="checkbox"
                checked={Boolean(form.saturday.enabled)}
                onChange={(e) => onSaturdayChange("enabled", e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 accent-slate-900"
              />
              <span>
                <span className="block text-sm font-semibold text-[#33332D]">
                  Enable Saturday WFH for this employee
                </span>
                <span className="mt-1 block text-xs text-[#929087]">
                  Only selected employees will be assigned Saturday WFH.
                </span>
              </span>
            </label>

            {form.saturday.enabled && (
              <div className="mt-4 max-w-sm">
                <Field label="Saturday required working time (minutes)">
                  <input
                    type="number"
                    min="1"
                    value={form.saturday.requiredWorkingMinutes}
                    onChange={(e) =>
                      onSaturdayChange("requiredWorkingMinutes", e.target.value)
                    }
                    className={inputClass}
                  />
                  <p className="mt-1.5 text-xs text-[#A5A298]">
                    Current value:{" "}
                    {minutesToHours(form.saturday.requiredWorkingMinutes)}{" "}
                    (default 6 hours)
                  </p>
                </Field>
              </div>
            )}
          </FormSection>

          <div className="flex flex-col-reverse gap-3 border-t border-[#EEECE5] pt-5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-full bg-[#F0EFE9] px-5 py-2.5 text-sm font-medium text-[#55544D] transition hover:bg-[#E8E6DE]"
            >
              Cancel
            </button>

            <button type="submit" disabled={saving} className={pillDark}>
              {saving && <Loader2 size={16} className="animate-spin" />}
              {editing ? "Save changes" : "Create employee"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function FormSection({ title, children }) {
  return (
    <section>
      <h3 className="mb-3 text-sm font-semibold text-[#33332D]">{title}</h3>
      {children}
    </section>
  );
}

function Field({ label, required = false, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm text-[#66655D]">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}

function StatCard({ label, value, icon: Icon, tone = "white" }) {
  return (
    <div
      className={`rounded-[24px] border border-[#EEECE5] p-5 sm:p-6 ${
        tone === "mint" ? "bg-[#E8F2EB]" : "bg-white"
      }`}
    >
      <div className="flex items-start justify-between">
        <p className="text-sm text-[#66655D]">{label}</p>
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E7EED7] text-[#252521]">
          <Icon size={17} />
        </div>
      </div>
      <p className="mt-4 text-4xl font-semibold tabular-nums tracking-tight text-[#252521]">
        {value}
      </p>
    </div>
  );
}

function RoleBadge({ role }) {
  const styles = {
    admin: "bg-[#F0EAF7] text-[#76618E]",
    hr: "bg-[#F8EDE3] text-[#9B704D]",
    manager: "bg-[#EAF0F5] text-[#58748C]",
    employee: "bg-[#F0EFE9] text-[#55544D]",
  };

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium capitalize ${
        styles[role] || styles.employee
      }`}
    >
      {role || "employee"}
    </span>
  );
}

function StatusBadge({ status }) {
  const active = status === "active";

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
        active ? "bg-[#E7EED7] text-[#66734A]" : "bg-[#F0EAF7] text-[#76618E]"
      }`}
    >
      {active ? "Active" : "Inactive"}
    </span>
  );
}

function ActionButton({ children, title, onClick, danger = false }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#D9D6CA] ${
        danger
          ? "hover:bg-[#FBF0ED] hover:text-[#A34D40]"
          : "hover:bg-[#EEF3DF] hover:text-[#252521]"
      }`}
    >
      {children}
    </button>
  );
}

function Alert({ type, message, onClose }) {
  const isError = type === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-2xl p-3.5 text-sm ${
        isError ? "bg-[#FBF0ED] text-[#A34D40]" : "bg-[#EEF3DF] text-[#66734A]"
      }`}
    >
      {isError ? (
        <AlertCircle size={18} className="mt-0.5 shrink-0" />
      ) : (
        <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
      )}
      <span>{message}</span>
      <button
        onClick={onClose}
        className="ml-auto"
        aria-label="Dismiss notification"
      >
        <X size={16} />
      </button>
    </div>
  );
}