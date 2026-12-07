
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Building2,
  Users,
  Pencil,
  Trash2,
  X,
  Loader2,
  RefreshCw,
  UserRound,
  Eye,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

const initialForm = {
  name: "",
  code: "",
  description: "",
  departmentHeadId: "",
};

function getErrorMessage(data, fallback) {
  return data?.message || data?.error || fallback;
}

function getId(value) {
  if (!value) return "";
  return typeof value === "string" ? value : value.toString();
}

export default function DepartmentsClient() {
  const [departments, setDepartments] = useState([]);
  const [managers, setManagers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState(null);
  const [viewingDepartment, setViewingDepartment] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchDepartments = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch("/api/departments", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Unable to load departments.")
        );
      }

      setDepartments(
        Array.isArray(data)
          ? data
          : data.departments || data.data?.departments || []
      );
    } catch (err) {
      setError(err.message || "Unable to load departments.");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchManagers = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        role: "manager",
        status: "active",
        limit: "100",
      });

      const response = await fetch(`/api/employees?${params}`, {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) return;

      setManagers(
        Array.isArray(data)
          ? data
          : data.employees || data.data?.employees || []
      );
    } catch (err) {
      console.error("Manager fetch failed:", err);
    }
  }, []);

  useEffect(() => {
    fetchDepartments();
    fetchManagers();
  }, [fetchDepartments, fetchManagers]);

  const filteredDepartments = useMemo(() => {
    return departments.filter((department) => {
      const query = search.trim().toLowerCase();

      const matchesSearch =
        !query ||
        department.name?.toLowerCase().includes(query) ||
        department.code?.toLowerCase().includes(query) ||
        department.description?.toLowerCase().includes(query) ||
        department.departmentHead?.name?.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "all" ||
        department.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [departments, search, statusFilter]);

  const activeCount = departments.filter(
    (department) => department.status === "active"
  ).length;

  const totalEmployees = departments.reduce(
    (total, department) =>
      total + Number(department.employeeCount || 0),
    0
  );

  function openCreateModal() {
    setEditingDepartment(null);
    setForm(initialForm);
    setError("");
    setModalOpen(true);
  }

  function openEditModal(department) {
    setEditingDepartment(department);
    setForm({
      name: department.name || "",
      code: department.code || "",
      description: department.description || "",
      departmentHeadId: getId(
        department.departmentHeadId ||
        department.departmentHead?._id
      ),
    });
    setError("");
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;

    setModalOpen(false);
    setEditingDepartment(null);
    setForm(initialForm);
    setError("");
  }

  function updateField(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!form.name.trim() || !form.code.trim()) {
      setError("Department name and code are required.");
      return;
    }

    setSaving(true);

    try {
      const isEditing = Boolean(editingDepartment);

      const url = isEditing
        ? `/api/departments/${getId(editingDepartment._id)}`
        : "/api/departments";

      const response = await fetch(url, {
        method: isEditing ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: form.name.trim(),
          code: form.code.trim().toUpperCase(),
          description: form.description.trim(),
          departmentHeadId: form.departmentHeadId || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Unable to save department.")
        );
      }

      setModalOpen(false);
      setEditingDepartment(null);
      setForm(initialForm);
      setSuccess(
        isEditing
          ? "Department updated successfully."
          : "Department created successfully."
      );

      await fetchDepartments();
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(department) {
    const confirmed = window.confirm(
      `Are you sure you want to deactivate "${department.name}"?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/departments/${getId(department._id)}`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            "Unable to deactivate this department."
          )
        );
      }

      setSuccess("Department deactivated successfully.");
      await fetchDepartments();
    } catch (err) {
      setError(err.message || "Unable to deactivate department.");
    }
  }

  return (
    <div className="space-y-7 bg-[#F3F2EE] p-4 sm:p-7">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-medium tracking-tight text-[#252521] sm:text-[40px]">
            Departments
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#85847C]">
            Organize your workforce into departments and assign department heads.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#252521] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#45443B]"
        >
          <Plus size={18} />
          Add Department
        </button>
      </div>

      {/* Notifications */}
      {error && !modalOpen && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#F0D8D2] bg-[#FBF0ED] p-4 text-sm text-[#A34D40]">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {error}
          <button
            onClick={() => setError("")}
            className="ml-auto"
            aria-label="Dismiss error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#D9E7D8] bg-[#EFF5EC] p-4 text-sm text-[#52734E]">
          <CheckCircle2 size={18} />
          {success}
          <button
            onClick={() => setSuccess("")}
            className="ml-auto"
            aria-label="Dismiss success"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Departments"
          value={departments.length}
          icon={Building2}
        />
        <StatCard
          label="Active Departments"
          value={activeCount}
          icon={CheckCircle2}
        />
        <StatCard
          label="Employees Assigned"
          value={totalEmployees}
          icon={Users}
        />
      </div>

      {/* Department table */}
      <div className="overflow-hidden rounded-[24px] border border-[#EEECE5] bg-white">
        <div className="flex flex-col gap-3 border-b border-[#EEECE5] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-[#252521]">
              All Departments
            </h2>
            <p className="mt-1 text-xs text-[#929087]">
              {filteredDepartments.length} department(s) found
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A5A298]"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search departments..."
                className="w-full w-full rounded-[13px] border border-[#E8E5DC] bg-[#F8F7F2] py-2.5 pl-9 pr-3 text-sm text-[#35352F] outline-none transition placeholder:text-[#A5A298] focus:border-[#B8B3A5] focus:ring-2 focus:ring-[#E8E5DC] sm:w-64"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-[13px] border border-[#E8E5DC] bg-[#F8F7F2] px-3 py-2.5 text-sm text-[#45443D] outline-none focus:border-[#B8B3A5]"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>

            <button
              onClick={fetchDepartments}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[#E8E5DC] bg-white px-4 py-2.5 text-sm font-medium text-[#66655D] transition hover:bg-[#F8F7F2] disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-[#85847C]">
            <Loader2 size={20} className="animate-spin" />
            Loading departments...
          </div>
        ) : filteredDepartments.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-4 text-center">
            <div className="mb-3 mb-3 rounded-2xl bg-[#F0EFE9] p-4">
              <Building2 size={28} className="text-[#A5A298]" />
            </div>
            <h3 className="font-semibold text-[#33332D]">
              No departments found
            </h3>
            <p className="mt-1 max-w-sm text-sm text-[#85847C]">
              {search || statusFilter !== "all"
                ? "Try changing your search or filters."
                : "Create your first department to get started."}
            </p>
            {!search && statusFilter === "all" && (
              <button
                onClick={openCreateModal}
                className="mt-4 text-sm font-semibold text-[#45443B] underline underline-offset-4"
              >
                + Add your first department
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-[#F8F7F2] text-[11px] uppercase tracking-[0.12em] text-[#929087]">
                <tr>
                  <th className="px-5 py-4 font-semibold">Department</th>
                  <th className="px-5 py-4 font-semibold">Department Head</th>
                  <th className="px-5 py-4 font-semibold">Employees</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                  <th className="px-5 py-4 text-right font-semibold">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#F0EEE8]">
                {filteredDepartments.map((department) => (
                  <tr
                    key={getId(department._id)}
                    className="transition hover:bg-[#FAF9F6]"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EEF3DF] text-[#66734A]">
                          <Building2 size={19} />
                        </div>
                        <div>
                          <p className="font-semibold text-[#33332D]">
                            {department.name}
                          </p>
                          <p className="mt-1 text-xs text-[#929087]">
                            Code: {department.code}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      {department.departmentHead?.name ? (
                        <div className="flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F0EFE9] text-xs font-semibold text-[#77766D]">
                            {department.departmentHead.name
                              .split(" ")
                              .map((part) => part[0])
                              .slice(0, 2)
                              .join("")
                              .toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-[#55544D]">
                              {department.departmentHead.name}
                            </p>
                            <p className="text-xs text-[#A5A298]">
                              Department Head
                            </p>
                          </div>
                        </div>
                      ) : (
                        <span className="text-sm text-[#A5A298]">
                          Not assigned
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-1.5 text-sm text-[#55544D]">
                        <Users size={15} className="text-[#A5A298]" />
                        {department.employeeCount || 0}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={department.status} />
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        <ActionButton
                          title="View department"
                          onClick={() => setViewingDepartment(department)}
                        >
                          <Eye size={17} />
                        </ActionButton>

                        <ActionButton
                          title="Edit department"
                          onClick={() => openEditModal(department)}
                        >
                          <Pencil size={17} />
                        </ActionButton>

                        {department.status === "active" && (
                          <ActionButton
                            title="Deactivate department"
                            danger
                            onClick={() => handleDeactivate(department)}
                          >
                            <Trash2 size={17} />
                          </ActionButton>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit modal */}
      {modalOpen && (
        <Modal
          title={
            editingDepartment ? "Edit Department" : "Create Department"
          }
          onClose={closeModal}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <FormField label="Department Name" required>
              <input
                value={form.name}
                onChange={(event) =>
                  updateField("name", event.target.value)
                }
                placeholder="e.g. Human Resources"
                required
                maxLength={100}
                className="w-full rounded-[13px] border border-[#E8E5DC] bg-[#F8F7F2] px-3.5 py-3 text-sm text-[#35352F] outline-none transition placeholder:text-[#A5A298] focus:border-[#B8B3A5] focus:ring-2 focus:ring-[#E8E5DC]"
              />
            </FormField>

            <FormField label="Department Code" required>
              <input
                value={form.code}
                onChange={(event) =>
                  updateField("code", event.target.value.toUpperCase())
                }
                placeholder="e.g. HR"
                required
                maxLength={20}
                className="w-full rounded-[13px] border border-[#E8E5DC] bg-[#F8F7F2] px-3.5 py-3 text-sm text-[#35352F] outline-none transition placeholder:text-[#A5A298] focus:border-[#B8B3A5] focus:ring-2 focus:ring-[#E8E5DC]"
              />
              <p className="mt-1 text-xs text-[#A5A298]">
                Use a unique short code for this department.
              </p>
            </FormField>

            <FormField label="Department Head">
              <select
                value={form.departmentHeadId}
                onChange={(event) =>
                  updateField("departmentHeadId", event.target.value)
                }
                className="w-full rounded-[13px] border border-[#E8E5DC] bg-[#F8F7F2] px-3.5 py-3 text-sm text-[#35352F] outline-none transition placeholder:text-[#A5A298] focus:border-[#B8B3A5] focus:ring-2 focus:ring-[#E8E5DC]"
              >
                <option value="">No department head assigned</option>
                {managers.map((manager) => (
                  <option
                    key={getId(manager._id)}
                    value={getId(manager._id)}
                  >
                    {manager.name}
                    {manager.employeeCode
                      ? ` (${manager.employeeCode})`
                      : ""}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-[#A5A298]">
                Only active manager accounts should appear here.
              </p>
            </FormField>

            <FormField label="Description">
              <textarea
                value={form.description}
                onChange={(event) =>
                  updateField("description", event.target.value)
                }
                placeholder="Briefly describe this department..."
                rows={3}
                maxLength={500}
                className="w-full resize-none rounded-[13px] border border-[#E8E5DC] bg-[#F8F7F2] px-3.5 py-3 text-sm text-[#35352F] outline-none transition placeholder:text-[#A5A298] focus:border-[#B8B3A5] focus:ring-2 focus:ring-[#E8E5DC]"
              />
            </FormField>

            <div className="flex justify-end gap-3 border-t border-[#EEECE5] pt-5">
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="rounded-full border border-[#E8E5DC] px-5 py-2.5 text-sm font-medium text-[#66655D] transition hover:bg-[#F8F7F2]"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-[#252521] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#45443B] disabled:opacity-60"
              >
                {saving && <Loader2 size={16} className="animate-spin" />}
                {editingDepartment ? "Save Changes" : "Create Department"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* View details modal */}
      {viewingDepartment && (
        <Modal
          title="Department Details"
          onClose={() => setViewingDepartment(null)}
        >
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-[#EEF3DF] p-3.5 text-[#66734A]">
                <Building2 size={25} />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-[#252521]">
                  {viewingDepartment.name}
                </h3>
                <p className="text-sm text-[#85847C]">
                  {viewingDepartment.code}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <DetailItem
                label="Employees"
                value={viewingDepartment.employeeCount || 0}
              />
              <DetailItem
                label="Status"
                value={viewingDepartment.status || "—"}
              />
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#A5A298]">
                Department Head
              </p>
              <p className="mt-1 text-sm text-slate-800">
                {viewingDepartment.departmentHead?.name || "Not assigned"}
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#A5A298]">
                Description
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-[#55544D]">
                {viewingDepartment.description || "No description added."}
              </p>
            </div>

            <div className="flex justify-end border-t border-[#EEECE5] pt-5">
              <button
                onClick={() => setViewingDepartment(null)}
                className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-medium text-[#55544D] hover:bg-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function StatCard({ label, value, icon: Icon }) {
  return (
    <div className="rounded-[24px] border border-[#EEECE5] bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-[#85847C]">{label}</p>
          <p className="mt-2 text-3xl font-medium tracking-tight text-[#252521] sm:text-[40px]">
            {value}
          </p>
        </div>
        <div className="rounded-2xl bg-[#EEF3DF] p-3.5 text-[#66734A]">
          <Icon size={21} />
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const active = status === "active";

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1.5 text-xs font-semibold ${
        active
          ? "bg-[#E8F2EB] text-[#52734E]"
          : "bg-[#F0EFE9] text-[#77766D]"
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
      className={`rounded-lg p-2 transition ${
        danger
          ? "text-[#A5A298] hover:bg-red-50 hover:text-red-600"
          : "text-[#A5A298] hover:bg-indigo-50 hover:text-indigo-600"
      }`}
    >
      {children}
    </button>
  );
}

function Modal({ title, children, onClose }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#252521]/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[26px] border border-[#EEECE5] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#EEECE5] px-6 py-5">
          <h2 className="font-semibold text-[#252521]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#A5A298] hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X size={19} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

function FormField({ label, required = false, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-[#55544D]">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}

function DetailItem({ label, value }) {
  return (
    <div className="rounded-2xl border border-[#EEECE5] bg-[#F8F7F2] p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1.5 font-semibold capitalize text-[#33332D]">
        {value}
      </p>
    </div>
  );
}
