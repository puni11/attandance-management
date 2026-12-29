"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronDown, ChevronRight, CircleCheck, Clock, LogOut, Mail, Phone, Search, Users, X } from "lucide-react";

const STATUS = {
  checked_in: { label: "Working", dot: "bg-emerald-500" },
  checked_out: { label: "Checked out", dot: "bg-blue-500" },
  not_checked_in: { label: "Not checked in", dot: "bg-amber-500" },
  on_leave: { label: "On leave", dot: "bg-purple-500" },
};

const PILL = {
  checked_in: "bg-[#DCEBD5] text-[#3F6B35]",
  checked_out: "bg-[#DFE8FA] text-[#2F5597]",
  not_checked_in: "bg-[#F9E7C4] text-[#8A5A0A]",
  on_leave: "bg-[#EBE5F5] text-[#5F4691]",
};

const CARDS = [
  { key: "all", label: "Team size", Icon: Users, tone: "bg-[#EAE4F4]" },
  { key: "checked_in", label: "Working", Icon: CircleCheck, tone: "bg-gradient-to-br from-[#EDF2DF] to-[#DEE8C9]" },
  { key: "checked_out", label: "Checked out", Icon: LogOut, tone: "bg-gradient-to-br from-[#E8EEFB] to-[#D7E2F7]" },
  { key: "on_leave", label: "On leave", Icon: CalendarDays, tone: "bg-[#F8F0D7]" },
  { key: "not_checked_in", label: "Not checked in", Icon: Clock, tone: "bg-[#F9E7DB]" },
];

const words = (v = "") => v.replaceAll("_", " ").replace(/^\w/, (l) => l.toUpperCase());
const hours = (m = 0) => `${Math.floor(m / 60)}h ${m % 60}m`;
const todayKey = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

function Avatar({ person }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EEF0F3] text-sm font-semibold text-[#5B606C]">
      {person.avatarUrl
        ? <img src={person.avatarUrl} alt="" className="h-full w-full object-cover" />
        : person.name[0]?.toUpperCase()}
    </span>
  );
}

function Row({ person, subtitle, onSelect }) {
  const status = STATUS[person.attendance.status];
  const pending = person.pendingLeaves + person.corrections.length;
  return (
    <button type="button" onClick={() => onSelect(person)}
      className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-3 py-3 text-left hover:bg-[#F4F2EE]">
      <Avatar person={person} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-[#202124]">{person.name}</span>
        <span className="block truncate text-xs text-[#5F6368]">{subtitle}</span>
      </span>
      {pending > 0 && (
        <span className="shrink-0 rounded-full bg-[#F9E7DB] px-2.5 py-1 text-xs text-[#9A4A20]">{pending} pending</span>
      )}
      <span className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs sm:w-32 sm:justify-center ${PILL[person.attendance.status]}`}>
        <span className={`h-2 w-2 rounded-full ${status.dot}`} />
        <span className="hidden sm:inline">{status.label}</span>
      </span>
    </button>
  );
}

function Node({ person, childrenOf, onSelect }) {
  const [open, setOpen] = useState(true);
  const reports = childrenOf.get(person._id) || [];
  const Icon = open ? ChevronDown : ChevronRight;
  return (
    <li>
      <div className="flex items-center gap-1">
        {reports.length ? (
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
            aria-label={`Toggle ${person.name}'s team`} className="rounded p-1">
            <Icon size={16} />
          </button>
        ) : <span className="w-6" />}
        <Row person={person} onSelect={onSelect}
          subtitle={[person.employeeCode, person.departmentName, reports.length && `${reports.length} direct`].filter(Boolean).join(", ")} />
      </div>
      {open && reports.length > 0 && (
        <ul className="ml-3 border-l border-[#E8EAED] pl-3">
          {reports.map((r) => <Node key={r._id} person={r} childrenOf={childrenOf} onSelect={onSelect} />)}
        </ul>
      )}
    </li>
  );
}

function Details({ person: p, managerName, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const a = p.attendance;
  const section = (title, rows) => (
    <section className="border-t border-[#E8EAED] py-4">
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      <dl className="space-y-1 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4">
            <dt className="text-[#5F6368]">{k}</dt>
            <dd className="text-right">{v ?? "NA"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );

  return (
    <div className="fixed inset-0 z-[70] flex justify-end">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/40" />
      <aside role="dialog" aria-modal="true" aria-label={p.name}
        className="relative h-full w-full max-w-md overflow-y-auto bg-white p-5">
        <div className="mb-4 flex items-center gap-3">
          <Avatar person={p} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold">{p.name}</h2>
            <p className="text-sm text-[#5F6368]">{p.employeeCode} {words(p.role)}</p>
          </div>
          <button type="button" autoFocus onClick={onClose} aria-label="Close details" className="rounded-full p-2">
            <X size={18} />
          </button>
        </div>

        <div className="mb-4 flex flex-wrap gap-2 text-sm">
          {p.email && <a href={`mailto:${p.email}`} className="flex items-center gap-2 rounded-full border px-4 py-2"><Mail size={15} /> Email</a>}
          {p.phone && <a href={`tel:${p.phone}`} className="flex items-center gap-2 rounded-full border px-4 py-2"><Phone size={15} /> {p.phone}</a>}
          {p.teamsChatUrl?.startsWith("https://") && <a href={p.teamsChatUrl} target="_blank" rel="noreferrer" className="rounded-full border px-4 py-2">Teams chat</a>}
        </div>

        {section("Profile", [
          ["Department", p.departmentName || null],
          ["Reports to", managerName],
          ["Joined", p.joiningDate],
          ["Office hours", p.workSchedule && `${p.workSchedule.officeStartTime} to ${p.workSchedule.officeEndTime}`],
        ])}
        {section("Selected day", [
          ["Status", STATUS[a.status].label],
          ["Mode", a.type && words(a.type)],
          ["Check in", a.checkIn && `${a.checkIn}${a.isLate ? " (late)" : ""}`],
          ["Check out", a.checkOut],
          ["Worked", a.checkOut && hours(a.workedMinutes)],
        ])}
        {section("This month", [
          ["Present days", p.month.presentDays],
          ["Late days", p.month.lateDays],
          ["Total worked", hours(p.month.workedMinutes)],
        ])}
        {section("Leave balance", [
          ["Total", p.leaveAllocation?.total],
          ["Used", p.leaveAllocation?.used],
          ["Balance", p.leaveAllocation?.balance],
        ])}

        <section className="border-t border-[#E8EAED] py-4 text-sm">
          <h3 className="mb-2 font-semibold">Recent leave requests</h3>
          {p.leaves.length === 0 && <p className="text-[#5F6368]">No leave requests.</p>}
          {p.leaves.map((l) => (
            <p key={l._id} className="mb-2">
              {words(l.type)}, {l.from} to {l.to} ({l.status})
              <span className="block text-[#5F6368]">{l.reason}</span>
            </p>
          ))}
        </section>

        <section className="border-t border-[#E8EAED] py-4 text-sm">
          <h3 className="mb-2 font-semibold">Pending attendance corrections</h3>
          {p.corrections.length === 0 && <p className="text-[#5F6368]">Nothing pending.</p>}
          {p.corrections.map((c) => (
            <p key={c._id} className="mb-2">
              {c.dateKey}: {words(c.type)}
              <span className="block text-[#5F6368]">{c.reason}</span>
            </p>
          ))}
        </section>
      </aside>
    </div>
  );
}

export default function TeamPage() {
  const [date, setDate] = useState(todayKey);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    (async () => {
      try {
        const res = await fetch(`/api/team/tree?date=${date}`, { cache: "no-store", signal: controller.signal });
        const result = await res.json();
        if (!res.ok || !result.success) throw new Error(result.message || "Failed to load your team.");
        setData(result);
      } catch (err) {
        if (err.name !== "AbortError") setError(err.message);
      }
    })();
    return () => controller.abort();
  }, [date, attempt]);

  const { childrenOf, names } = useMemo(() => {
    const childrenOf = new Map();
    const names = new Map(data ? [[data.root._id, data.root.name]] : []);
    for (const p of data?.team || []) {
      names.set(p._id, p.name);
      if (!childrenOf.has(p.managerId)) childrenOf.set(p.managerId, []);
      childrenOf.get(p.managerId).push(p);
    }
    return { childrenOf, names };
  }, [data]);

  const team = data?.team || [];
  const q = query.trim().toLowerCase();
  const matches = team.filter((p) =>
    [p.name, p.employeeCode, p.email, p.departmentName].some((v) => v.toLowerCase().includes(q))
  );
  const count = (s) => team.filter((p) => p.attendance.status === s).length;

  return (
    <div className="w-full space-y-4 text-[#202124] p-6 sm:p-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">My Team Tree</h2>
        <input type="date" aria-label="Attendance date" value={date} max={todayKey()}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          className="rounded-full bg-white px-4 py-2 text-sm" />
      </div>

      {error && (
        <p role="alert" className="mt-6 text-sm">
          {error} <button type="button" onClick={() => setAttempt(attempt + 1)} className="font-semibold underline">Try again</button>
        </p>
      )}
      {!data && !error && <p role="status" className="mt-6 text-sm text-[#5F6368]">Loading your team…</p>}

      {data && (
        <>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {CARDS.map(({ key, label, Icon, tone }) => {
              const total = key === "all" ? team.length : count(key);
              return (
                <li key={key} className={`rounded-3xl p-5 ${tone}`}>
                  <p className="flex items-center gap-2 text-sm text-[#5F6368]"><Icon size={16} /> {label}</p>
                  <p className="mt-4 flex items-center gap-3">
                    <span className="text-3xl">{total}</span>
                    {key !== "all" && (
                      <span className="rounded-full bg-white/60 px-2.5 py-0.5 text-xs">
                        {team.length ? Math.round((total / team.length) * 100) : 0}%
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-xs text-[#7A7E87]">{key === "all" ? "people reporting to you" : "of your team"}</p>
                </li>
              );
            })}
          </ul>

          <section className="rounded-3xl bg-white p-4">
          <label className="mb-2 flex h-11 items-center gap-2 rounded-full bg-[#F4F2EE] px-4">
            <Search size={17} className="text-[#5F6368]" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
              aria-label="Search team" placeholder="Search team" className="w-full bg-transparent text-sm outline-none" />
          </label>

          {!team.length ? (
            <p className="text-sm text-[#5F6368]">No one reports to you yet.</p>
          ) : q ? (
            <ul>
              {matches.map((p) => (
                <li key={p._id} className="flex">
                  <Row person={p} onSelect={setSelected} subtitle={`Reports to ${names.get(p.managerId) || "NA"}`} />
                </li>
              ))}
              {!matches.length && <li className="text-sm text-[#5F6368]">No match for “{query}”.</li>}
            </ul>
          ) : (
            <ul>
              {(childrenOf.get(data.root._id) || []).map((p) => (
                <Node key={p._id} person={p} childrenOf={childrenOf} onSelect={setSelected} />
              ))}
            </ul>
          )}
          </section>
        </>
      )}

      {selected && (
        <Details person={selected} managerName={names.get(selected.managerId)} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}