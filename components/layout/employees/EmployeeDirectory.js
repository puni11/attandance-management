"use client";

import { useCallback, useEffect, useState } from "react";
import { Search, RefreshCw, X, Hash, Clock, MapPin, Building2, UserRound, MessageCircle } from "lucide-react";

const FILTERS = [
  { value: "all", label: "All employees", key: "total" },
  { value: "checked_in", label: "Working", key: "checkedIn" },
  { value: "checked_out", label: "Checked out", key: "checkedOut" },
  { value: "not_checked_in", label: "Not checked in", key: "notCheckedIn" },
];
const DOTS = { checked_in: "bg-emerald-500", checked_out: "bg-blue-500", not_checked_in: "bg-amber-500" };
const outline = "rounded-xl border border-[#E6E7EB] bg-white px-4 py-2.5 text-center text-sm font-medium text-[#181B25] hover:bg-[#F6F7F8]";

const TINTS = {
  checked_in: "from-[#EDF2DF] to-[#DEE8C9]",
  checked_out: "from-[#E8EEFB] to-[#D7E2F7]",
  not_checked_in: "from-[#FBF1E4] to-[#F5E4CC]",
};

const formatRole = (value = "") =>
  value.replaceAll("_", " ").replace(/\b\w/g, (l) => l.toUpperCase());

const initials = (name = "") =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "U";

function Avatar({ employee, className }) {
  return (
    <div className={`${className} flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EEF0F3] font-semibold text-[#5B606C]`}>
      {employee.avatarUrl
        ? <img src={employee.avatarUrl} alt="" className="h-full w-full object-cover" />
        : initials(employee.name)}
    </div>
  );
}

function TeamsButton({ url }) {
  const base = "flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold";
  if (!url) {
    return (
      <button type="button" disabled className={`${base} cursor-not-allowed bg-[#E9EAED] text-[#8B8F99]`}>
        <MessageCircle size={16} /> Teams chat unavailable
      </button>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={`${base} bg-[#1C1C1E] text-white hover:bg-[#2A2E3A]`}>
      <MessageCircle size={16} /> Chat on Teams
    </a>
  );
}

function Profile({ employee: e, action, compact }) {
  const a = e.attendance;
  const stats = [
    [Hash, "text-amber-500", e.employeeCode, "Code"],
    [Clock, "text-blue-500", a?.checkIn, "Check-in"],
    [MapPin, "text-violet-500", a?.attendanceType, "Type"],
  ];
  return (
    <>
      <div className={`${compact ? "h-24" : "h-36"} overflow-hidden rounded-[22px] bg-gradient-to-br from-[#C9D8AC] via-[#D9E3F5] to-[#F5DCC0]`}>
        {e.coverImageUrl && <img src={e.coverImageUrl} alt="" className="h-full w-full object-cover" />}
      </div>
      <div className="relative -mt-10 flex items-end justify-between gap-3 px-3">
        <div className="relative shrink-0">
          <Avatar employee={e} className="h-20 w-20 border-4 border-white text-lg" />
          <span className={`absolute bottom-1 right-1 h-4 w-4 rounded-full border-2 border-white ${DOTS[a?.status] || "bg-gray-400"}`} />
        </div>
        <span className="mb-1 flex min-w-0 items-center gap-1.5 rounded-full border border-[#EEEFF2] bg-white px-3 py-1.5 text-xs font-semibold text-[#181B25] shadow-sm">
          <Building2 size={14} className="shrink-0 text-[#D92D20]" />
          <span className="truncate">{e.departmentName || "No department"}</span>
        </span>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 px-1">
        <div className="min-w-0">
          <h3 className="truncate text-xl font-semibold text-[#181B25]">{e.name || "Unnamed employee"}</h3>
          <p className="truncate text-sm text-[#8B8F99]">{formatRole(e.role) || "Employee"} ({a?.label || "Unknown"})</p>
        </div>
        {action}
      </div>
      <dl className="my-4 grid grid-cols-3 rounded-2xl border border-[#EEEFF2] p-3">
        {stats.map(([Icon, color, value, label]) => (
          <div key={label} className="flex min-w-0 gap-1.5">
            <Icon size={16} className={`mt-0.5 shrink-0 ${color}`} />
            <div className="flex min-w-0 flex-col-reverse">
              <dt className="text-xs text-[#8B8F99]">{label}</dt>
              <dd className="truncate text-sm font-semibold capitalize text-[#181B25]" title={value}>{value || "—"}</dd>
            </div>
          </div>
        ))}
      </dl>
    </>
  );
}

function Card({ employee: e, onOpen }) {
  const a = e.attendance;
  const pill = "flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-medium";
  return (
    <article className={`flex flex-col overflow-hidden rounded-[28px] bg-gradient-to-br ${TINTS[a?.status] || TINTS.not_checked_in}`}>
      <div className="relative h-32 bg-gradient-to-r from-[#C9D8AC] via-[#D9E3F5] to-[#F5DCC0]">
        {e.coverImageUrl
          ? <img src={e.coverImageUrl} alt="" className="h-full w-full object-cover" />
          : <div className="h-full w-full bg-[repeating-linear-gradient(90deg,transparent_0,rgba(255,255,255,0.35)_20%,transparent_20%)]" />}
      </div>

      <div className="relative -mt-12 flex items-end justify-between gap-3 px-5">
        <div className="relative shrink-0">
          <Avatar employee={e} className="h-24 w-24 border-[6px] border-white/90 text-xl" />
          <span className={`absolute bottom-2 right-2 h-4 w-4 rounded-full border-2 border-white ${DOTS[a?.status] || "bg-gray-400"}`} />
        </div>
        {e.teamsChatUrl ? (
          <a href={e.teamsChatUrl} target="_blank" rel="noopener noreferrer" className={`${pill} bg-[#1C1C1E] text-white hover:bg-[#2A2A2A]`}>
            Chat on Teams
          </a>
        ) : (
          <button type="button" disabled title="No Teams link for this employee" className={`${pill} cursor-not-allowed bg-[#E9EAED] text-[#8B8F99]`}>
            Chat on Teams
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col px-5 pb-5 pt-3">
        <h3 className="truncate text-xl font-medium text-[#111]">{e.name || "Unnamed employee"}</h3>
        <p className="truncate text-sm text-[#8B8F99]">{e.employeeCode || "No employee code"}</p>
        <p className="mt-4 truncate text-sm text-[#222]">
          {a?.label || "Unknown"}{a?.checkIn ? `, in at ${a.checkIn}` : ""}
        </p>
        <p className="truncate text-sm text-[#222]">
          {[formatRole(e.role), e.departmentName].filter(Boolean).join(", ") || "Employee"}
        </p>
        <button type="button" onClick={() => onOpen(e._id)} aria-label={`See ${e.name}'s profile`}
          className="mt-4 self-start text-sm font-medium text-[#111] underline underline-offset-4">
          See profile
        </button>
      </div>
    </article>
  );
}

function Rows({ title, rows }) {
  return (
    <section className="border-t border-[#EEEFF2] py-3">
      <h3 className="mb-2 text-[15px] font-medium text-[#181B25]">{title}</h3>
      <dl>
        {rows.filter(([, value]) => value).map(([label, value]) => (
          <div key={label} className="grid grid-cols-[105px_1fr] gap-2 py-1 text-xs">
            <dt className="text-[#8B8F99]">{label}</dt>
            <dd className="min-w-0 break-words text-[#181B25]">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Details({ employee: e, isPrivileged, onClose }) {
  const a = e.attendance;

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/40" />
      <div role="dialog" aria-modal="true" aria-label={e.name} className="relative max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-[30px] bg-white shadow-2xl">
        <div className="p-3">
          <button type="button" autoFocus onClick={onClose} aria-label="Close details" className="absolute right-5 top-5 z-10 rounded-full bg-white/90 p-2">
            <X size={16} />
          </button>
          <Profile employee={e} compact />
          <div className="px-2 pb-2">
          {e.bio && <p className="mb-4 text-sm leading-6 text-[#5B606C]">{e.bio}</p>}
          <Rows title="Attendance" rows={[["Status", a?.label], ["Check-in", a?.checkIn], ["Check-out", a?.checkOut]]} />
          <Rows title="Work information" rows={[
            ["Employee code", e.employeeCode],
            ["Role", formatRole(e.role)],
            ["Department", e.departmentName || e.departmentId],
            ...(isPrivileged ? [["Joining date", e.joiningDate], ["Manager ID", e.reportingManagerId]] : []),
          ]} />
          <Rows title="Contact information" rows={[
            ["Work email", e.email],
            ...(isPrivileged ? [["Phone", e.phone], ["Personal email", e.personalEmail], ["Date of birth", e.dateOfBirth], ["Address", e.address]] : []),
          ]} />
          {!isPrivileged && <p className="mb-4 text-xs text-[#8B8F99]">Personal contact details are only visible to HR and Admin.</p>}

          <div className="space-y-2 border-t border-[#EEEFF2] pt-4">
            <TeamsButton url={e.teamsChatUrl} />
            {e.email && <a href={`mailto:${e.email}`} className={`${outline} block !rounded-full`}>Send email</a>}
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function EmployeeDirectory() {
  const [data, setData] = useState({ employees: [], summary: {}, isPrivileged: false });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [department, setDepartment] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const close = useCallback(() => setSelectedId(null), []);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const response = await fetch("/api/employees/directory", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to load employees.");
      setData({
        employees: result.employees || [],
        summary: result.summary || {},
        isPrivileged: Boolean(result.isPrivileged),
      });
      setError("");
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, 60000);
    return () => clearInterval(interval);
  }, [load]);

  const query = search.trim().toLowerCase();
  const departmentOf = (e) => e.departmentName || e.departmentId || "";
  const departments = [...new Set([...data.employees.map(departmentOf), department].filter(Boolean))]
    .sort((a, b) => String(a).localeCompare(String(b)));
  const list = data.employees.filter((e) =>
    (!department || String(departmentOf(e)) === department) &&
    (filter === "all" || e.attendance?.status === filter) &&
    (!query || [e.name, e.employeeCode, e.email, e.departmentName, e.role]
      .some((v) => v?.toLowerCase().includes(query)))
  );
  // looked up by id so the open profile updates on each refresh
  const selected = data.employees.find((e) => e._id === selectedId);

  return (
    <div className="min-h-screen bg-[#F3F2EE] p-3 sm:p-8">
      <div className="mx-auto max-w-7xl space-y-4">
        <header className="rounded-[28px] bg-gradient-to-br from-[#EDF2DF] to-[#DEE8C9] p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[#181B25]">Employee directory</h1>
              <p className="text-sm text-[#8B8F99]">Attendance refreshes every minute.</p>
            </div>
            <button type="button" onClick={load} disabled={refreshing} className={`${outline} inline-flex items-center gap-2 disabled:opacity-50`}>
              <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} /> Refresh
            </button>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {FILTERS.map((f) => (
              <button key={f.value} type="button" onClick={() => setFilter(f.value)} aria-pressed={filter === f.value}
                className={`rounded-2xl p-3 text-left ${filter === f.value ? "bg-white shadow-sm" : "bg-white/50 hover:bg-white/80"}`}>
                <span className="block text-xs text-[#8B8F99]">{f.label}</span>
                <span className="text-xl font-semibold text-[#181B25]">{data.summary[f.key] ?? 0}</span>
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <label className="flex flex-1 items-center gap-2 rounded-xl border border-transparent bg-white/70 px-3 focus-within:border-[#181B25]">
            <Search size={16} className="text-[#8B8F99]" />
            <input type="search" aria-label="Search employees" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, code, email, department or role"
              className="w-full bg-transparent py-2.5 text-sm outline-none" />
          </label>
          <select aria-label="Filter by department" value={department} onChange={(e) => setDepartment(e.target.value)}
            className="rounded-xl border border-transparent bg-white/70 px-3 py-2.5 text-sm text-[#181B25] outline-none focus:border-[#181B25] sm:w-56">
            <option value="">All departments</option>
            {departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          </div>
        </header>

        {error && (
          <p role="alert" className="rounded-xl bg-white p-4 text-sm text-[#B42318]">
            {error} <button type="button" onClick={load} className="font-semibold underline">Try again</button>
          </p>
        )}

        {loading ? (
          <p role="status" className="rounded-[24px] bg-white p-10 text-center text-sm text-[#8B8F99]">Loading employees…</p>
        ) : list.length === 0 ? (
          !error && <p className="rounded-[24px] bg-white p-10 text-center text-sm text-[#8B8F99]">No employees found. Try another search or filter.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((e) => <Card key={e._id} employee={e} onOpen={setSelectedId} />)}
          </div>
        )}
      </div>

      {selected && <Details employee={selected} isPrivileged={data.isPrivileged} onClose={close} />}
    </div>
  );
}