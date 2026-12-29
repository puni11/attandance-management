"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search, X, ArrowLeft, Mail } from "lucide-react";

const DOTS = { checked_in: "bg-emerald-500", checked_out: "bg-blue-500", not_checked_in: "bg-amber-500" };
const TINTS = {
  checked_in: "from-[#EDF2DF] to-[#DEE8C9]",
  checked_out: "from-[#E8EEFB] to-[#D7E2F7]",
  not_checked_in: "from-[#FBF1E4] to-[#F5E4CC]",
};

const formatRole = (value = "") =>
  value.replaceAll("_", " ").replace(/\b\w/g, (l) => l.toUpperCase());

const initials = (name = "") =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "U";

// Shows ISO dates as IST time, and leaves other strings as they are
const formatTime = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" });
};

function Avatar({ employee, className }) {
  return (
    <div className={`${className} flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EEF0F3] font-semibold text-[#5B606C]`}>
      {employee.avatarUrl
        ? <img src={employee.avatarUrl} alt="" className="h-full w-full object-cover" />
        : initials(employee.name)}
    </div>
  );
}

function Results({ query, list, active, loading, error, onPick, onRetry }) {
  const note = "px-4 py-6 text-center text-sm text-[#5F6368]";
  if (error) {
    return (
      <p role="alert" className={note}>
        {error} <button type="button" onClick={onRetry} className="font-semibold underline">Try again</button>
      </p>
    );
  }
  if (loading) return <p role="status" className={note}>Loading employees…</p>;
  if (!query) return <p className={note}>Type a name, code, email, department or role.</p>;
  if (!list.length) return <p role="status" className={note}>No employee matches “{query}”.</p>;

  return (
    <ul className="p-2">
      {list.map((e, index) => (
        <li key={e._id}>
          <button
            type="button"
            onClick={() => onPick(e._id)}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-[#F1F3F4] ${index === active ? "bg-[#F1F3F4]" : ""}`}
          >
            <Avatar employee={e} className="h-10 w-10 text-xs" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-[#202124]">{e.name || "Unnamed employee"}</span>
              <span className="block truncate text-xs text-[#5F6368]">
                {[e.employeeCode, e.departmentName].filter(Boolean).join(", ") || formatRole(e.role)}
              </span>
            </span>
            <span title={e.attendance?.label} className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOTS[e.attendance?.status] || "bg-gray-400"}`} />
          </button>
        </li>
      ))}
    </ul>
  );
}

function EmployeeCard({ employee: e, onClose }) {
  const a = e.attendance;
  const pill = "flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium";

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 font-sans">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/40" />
      <article
        role="dialog"
        aria-modal="true"
        aria-label={e.name}
        className={`relative max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-[28px] bg-gradient-to-br shadow-2xl ${TINTS[a?.status] || TINTS.not_checked_in}`}
      >
        <div className="h-32 bg-gradient-to-r from-[#C9D8AC] via-[#D9E3F5] to-[#F5DCC0]" />
        <button type="button" autoFocus onClick={onClose} aria-label="Close card" className="absolute right-3 top-3 rounded-full bg-white/90 p-2">
          <X size={16} />
        </button>

        <div className="relative -mt-12 flex items-end justify-between gap-3 px-5">
          <div className="relative shrink-0">
            <Avatar employee={e} className="h-24 w-24 border-[6px] border-white/90 text-xl" />
            <span className={`absolute bottom-2 right-2 h-4 w-4 rounded-full border-2 border-white ${DOTS[a?.status] || "bg-gray-400"}`} />
          </div>
          <p className={`mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-200/50 backdrop-blur-2xl border border-emerald-300 px-3 py-1 text-sm ${a?.status === "checked_in" ? "text-emerald-700" : "text-[#5F6368]"}`}>
            <span className={`h-2 w-2 rounded-full ${DOTS[a?.status] || "bg-gray-400"}`} />
            {a?.status === "checked_in" ? "Working" : "Not working"}
          </p>
        </div>

        <div className="px-5 pb-5 pt-3">
          <h3 className="break-words text-xl font-medium text-[#111]">{e.name || "Unnamed employee"}</h3>
          <p className="text-sm text-[#8B8F99]">
            {e.employeeCode || "No employee code"} - {formatRole(e.role)} | Working from {a?.attendanceType || "NA"}
          </p>

          <p className="mt-2 text-sm text-[#222]">
            {a?.label || "Unknown"}
            {a?.checkIn ? `, in at ${formatTime(a.checkIn)}` : ""}
            {a?.checkOut ? `, out at ${formatTime(a.checkOut)}` : ""}
          </p>
          <p className="text-sm text-[#222]">Department - {e.departmentName || "NA"}</p>
          <p className="mt-2 text-sm text-[#222]">
            <span className="text-[#5F6368]">Manager: </span>
            {e.managerName || "Not assigned"}
          </p>
          {e.email && (
            <a href={`mailto:${e.email}`} className={`${pill} mt-4 bg-white text-[#111]`}>
              <Mail size={16} /> Send email
            </a>
          )}
        </div>
      </article>
    </div>
  );
}

export default function HeaderSearch() {
  const [query, setQuery] = useState("");
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dropdown, setDropdown] = useState(false); // desktop
  const [sheet, setSheet] = useState(false); // mobile
  const [active, setActive] = useState(0);
  const [selected, setSelected] = useState(null);
  const wrapRef = useRef(null);
  const loadedAt = useRef(0);

  // Loads on first use, then again if the data is over a minute old
  const load = async () => {
    if (Date.now() - loadedAt.current < 60000) return;
    loadedAt.current = Date.now();
    setLoading(!employees.length);
    setError("");
    try {
      const response = await fetch("/api/employees/directory", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to load employees.");
      setEmployees(result.employees || []);
    } catch (err) {
      loadedAt.current = 0;
      setError(err.message || "Unable to load employees.");
    } finally {
      setLoading(false);
    }
  };

  const q = query.trim().toLowerCase();
  const list = q
    ? employees
        .filter((e) =>
          [e.name, e.employeeCode, e.email, e.departmentName, formatRole(e.role)]
            .some((v) => v?.toLowerCase().includes(q))
        )
        .slice(0, 8)
    : [];

  const pick = (id) => {
    setSelected(employees.find((e) => e._id === id) || null);
    setDropdown(false);
    setSheet(false);
    setQuery("");
  };

  const closeAll = () => {
    setDropdown(false);
    setSheet(false);
  };

  useEffect(() => {
    if (!dropdown) return;
    const onDown = (event) => {
      if (!wrapRef.current?.contains(event.target)) setDropdown(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [dropdown]);

  // Stop the page scrolling behind the mobile search or the card
  useEffect(() => {
    if (!sheet && !selected) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [sheet, selected]);

  const inputProps = {
    type: "search",
    value: query,
    "aria-label": "Search employees",
    placeholder: "Search employees",
    enterKeyHint: "search",
    autoComplete: "off",
    onChange: (event) => {
      setQuery(event.target.value);
      setActive(0);
    },
    onKeyDown: (event) => {
      if (event.key === "Escape") closeAll();
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActive((i) => Math.max(0, Math.min(i + 1, list.length - 1)));
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActive((i) => Math.max(i - 1, 0));
      }
      if (event.key === "Enter" && list[active]) {
        event.preventDefault(); // stops this Enter from clicking the card's close button
        pick(list[active]._id);
      }
    },
  };

  const results = (
    <Results query={query.trim()} list={list} active={active} loading={loading} error={error} onPick={pick}
      onRetry={() => { loadedAt.current = 0; load(); }} />
  );

  return (
    <div className="font-sans">
      {/* Desktop and tablet */}
      <div ref={wrapRef} className="relative hidden md:block">
        <label className="flex h-10 w-64 items-center gap-2 rounded-full bg-white px-4 ring-1 ring-[#E8EAED] focus-within:ring-2 focus-within:ring-[#1A73E8] lg:w-80">
          <Search size={17} className="shrink-0 text-[#5F6368]" />
          <input {...inputProps}
            onFocus={() => { setDropdown(true); load(); }}
            onChange={(event) => { inputProps.onChange(event); setDropdown(true); }}
            className="w-full bg-transparent text-sm outline-none" />
        </label>
        {dropdown && (
          <div className="absolute right-0 top-12 z-50 max-h-[70vh] w-full overflow-y-auto rounded-2xl border border-black/5 bg-white shadow-[0_12px_40px_rgba(60,64,67,0.22)]">
            {results}
          </div>
        )}
      </div>

      {/* Mobile trigger */}
      <button type="button" aria-label="Search employees" onClick={() => { setSheet(true); load(); }}
        className="flex h-10 w-10 items-center justify-center rounded-full text-[#5F6368] hover:bg-[#F1F3F4] md:hidden">
        <Search size={20} strokeWidth={1.9} />
      </button>

      {/* Portals: the header's backdrop blur would otherwise trap fixed elements inside it */}
      {sheet && createPortal(
        <div role="dialog" aria-modal="true" aria-label="Search employees" className="fixed inset-x-0 top-0 z-[60] flex h-[100dvh] flex-col bg-white md:hidden">
          <div className="flex items-center gap-2 border-b border-[#E8EAED] p-3">
            <button type="button" aria-label="Close search" onClick={closeAll} className="rounded-full p-2">
              <ArrowLeft size={20} />
            </button>
            {/* text-base stops iOS from zooming in */}
            <input {...inputProps} autoFocus className="h-10 min-w-0 flex-1 rounded-full bg-[#F1F3F4] px-4 text-base outline-none" />
          </div>
          <div className="flex-1 overflow-y-auto">{results}</div>
        </div>,
        document.body
      )}

      {selected && createPortal(
        <EmployeeCard employee={selected} onClose={() => setSelected(null)} />,
        document.body
      )}
    </div>
  );
}