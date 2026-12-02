"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, ArrowRight, Building2, CalendarClock, CalendarDays, CheckCircle2, ChevronLeft,
  ChevronRight, Clock3, FileClock, Hourglass, LogIn, LogOut, RefreshCw, Timer, TrendingDown,
  TrendingUp, UserCheck, Users, Wallet,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const DEFAULT_ENDPOINT = "/api/dashboard/summary";

const STATUS = {
  present: { label: "On time", badge: "bg-emerald-50 text-emerald-700" },
  late: { label: "Late", badge: "bg-amber-50 text-amber-700" },
  half_day: { label: "Half day", badge: "bg-orange-50 text-orange-700" },
};

const LEAVE_STATUS = {
  pending: "bg-amber-50 text-amber-700",
  approved: "bg-emerald-50 text-emerald-700",
  rejected: "bg-rose-50 text-rose-700",
  cancelled: "bg-slate-100 text-slate-600",
};

const WORKDAY_REASONS = {
  HOLIDAY: "Public holiday",
  SUNDAY: "Weekly off",
  SATURDAY_OFF: "Saturday off",
  APPROVED_FULL_DAY_LEAVE: "On approved leave",
  APPROVED_LEAVE: "On approved leave",
  APPROVED_HALF_DAY_LEAVE: "Approved half-day leave",
};

const ATTENDANCE_SERIES = [
  { key: "present", label: "On time", color: "bg-emerald-500" },
  { key: "late", label: "Late", color: "bg-amber-400" },
  { key: "halfDay", label: "Half day", color: "bg-orange-500" },
];

const PILL_TONES = {
  good: "bg-emerald-50 text-emerald-600",
  bad: "bg-rose-50 text-rose-500",
  warn: "bg-amber-50 text-amber-600",
  neutral: "bg-slate-100 text-slate-500",
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function minutesOf(time) {
  if (!time) return null;
  const [h, m] = time.split(":").map(Number);
  return Number.isNaN(h) || Number.isNaN(m) ? null : h * 60 + m;
}
function formatMinutes(value) {
  const minutes = Math.round(Number(value || 0));
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}
function formatTime(value) {
  if (!value) return "—";
  const [hours, minutes] = value.split(":");
  const hour = Number(hours);
  return `${hour % 12 || 12}:${minutes} ${hour >= 12 ? "PM" : "AM"}`;
}
function utcDate(key) {
  return new Date(`${key}T00:00:00.000Z`);
}
function formatDate(key, options = { day: "2-digit", month: "short" }) {
  if (!key) return "—";
  return utcDate(key).toLocaleDateString("en-IN", { ...options, timeZone: "UTC" });
}
function daysBetween(fromKey, toKey) {
  return Math.round((utcDate(toKey) - utcDate(fromKey)) / 86400000);
}
function relativeDay(key, todayKey) {
  const diff = daysBetween(todayKey, key);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return `In ${diff} days`;
}
function greeting(time) {
  const hour = Math.floor((minutesOf(time) ?? 12 * 60) / 60);
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
function statusOf(record) {
  if (!record) return null;
  return record.status in STATUS ? record.status : "present";
}
function niceMax(max) {
  if (max <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  const n = max / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}
function leaveRange(leave) {
  if (!leave.startDate) return "—";
  if (!leave.endDate || leave.endDate === leave.startDate) return formatDate(leave.startDate);
  return `${formatDate(leave.startDate)} – ${formatDate(leave.endDate)}`;
}

/* ------------------------------------------------------------------ */
/* Building blocks                                                     */
/* ------------------------------------------------------------------ */

function Card({ title, subtitle, action, children, className = "" }) {
  return (
    <section className={`rounded-2xl border border-slate-200/80 bg-white p-5 ${className}`}>
      {(title || action) && (
        <header className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-medium text-slate-500">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

function DeltaPill({ tone = "neutral", children }) {
  const Icon = tone === "bad" ? TrendingDown : tone === "good" ? TrendingUp : null;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${PILL_TONES[tone]}`}>
      {Icon && <Icon size={11} />}
      {children}
    </span>
  );
}

function Kpi({ label, value, pill, pillTone, footer, icon: Icon, tone = "bg-slate-100 text-slate-600", children }) {
  return (
    <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white">
      <div className="p-4 pb-3">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <span className={`flex h-7 w-7 items-center justify-center rounded-full ${tone}`}>
            <Icon size={14} />
          </span>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <p className="text-2xl font-semibold tabular-nums tracking-tight text-slate-900">{value}</p>
          {pill && <DeltaPill tone={pillTone}>{pill}</DeltaPill>}
        </div>
        {children}
      </div>
      <div className="mt-auto flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-500">
        <span className="truncate">{footer}</span>
        <ArrowRight size={13} className="shrink-0 text-slate-400" />
      </div>
    </div>
  );
}

function Pill({ className, children }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${className}`}>
      {children}
    </span>
  );
}

function Empty({ children }) {
  return <p className="py-8 text-center text-sm text-slate-400">{children}</p>;
}

function Legend({ items }) {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5 text-xs text-slate-500">
          <span className={`h-2 w-2 rounded-full ${item.color}`} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

function PillTabs({ items, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <button
          key={item}
          type="button"
          onClick={() => onChange(item)}
          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
            value === item ? "border-blue-200 bg-blue-50 text-blue-600" : "border-slate-200 text-slate-500 hover:bg-slate-50"
          }`}
        >
          {item}
        </button>
      ))}
    </div>
  );
}

function ProgressBar({ value, max, tone = "bg-blue-600", track = "bg-slate-100", size = "h-1.5" }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className={`${size} w-full overflow-hidden rounded-full ${track}`}>
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Ranked list with thick coloured bars (like the "Top location" card). */
function RankBars({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1.5 flex justify-between text-sm">
            <span className="font-semibold text-slate-800">{r.label}</span>
            <span className="tabular-nums text-slate-500">{r.value}</span>
          </div>
          <ProgressBar value={r.value} max={max} tone={r.color} size="h-1.5" />
        </li>
      ))}
    </ul>
  );
}

/** Smooth area chart with hover tooltip. rows: [{ date, ... }] */
function AreaChart({ data, getValue, getLabel, getSubLabel, formatTick = (v) => v, formatValue = (v) => v, reference, getTitle, height = 200 }) {
  const [hover, setHover] = useState(null);
  const values = data.map(getValue);
  const top = niceMax(Math.max(reference?.value || 0, ...values));
  const W = 1000;
  const step = data.length > 1 ? W / (data.length - 1) : W;
  const pts = values.map((v, i) => [i * step, height - (v / top) * height]);

  let line = "";
  pts.forEach((p, i) => {
    if (i === 0) { line = `M${p[0]},${p[1]}`; return; }
    const prev = pts[i - 1];
    const cx = (prev[0] + p[0]) / 2;
    line += ` C${cx},${prev[1]} ${cx},${p[1]} ${p[0]},${p[1]}`;
  });
  const area = pts.length ? `${line} L${pts[pts.length - 1][0]},${height} L0,${height} Z` : "";
  const ticks = [1, 0.75, 0.5, 0.25, 0];
  const hp = hover != null ? pts[hover] : null;

  return (
    <div className="flex gap-3">
      <div className="flex flex-col justify-between pb-6 text-[11px] tabular-nums text-slate-400" style={{ height: height + 24 }}>
        {ticks.map((t) => <span key={t} className="leading-none">{formatTick(Math.round(top * t * 10) / 10)}</span>)}
      </div>

      <div className="min-w-0 flex-1">
        <div
          className="relative"
          style={{ height }}
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = (e.clientX - rect.left) / rect.width;
            setHover(Math.max(0, Math.min(data.length - 1, Math.round(ratio * (data.length - 1)))));
          }}
        >
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 border-t border-slate-100" style={{ bottom: `${t * 100}%` }} />
          ))}
          {reference?.value > 0 && (
            <div className="absolute inset-x-0 border-t border-dashed border-slate-300" style={{ bottom: `${(reference.value / top) * 100}%` }}>
              <span className="absolute right-0 -top-4 bg-white px-1 text-[11px] text-slate-400">{reference.label}</span>
            </div>
          )}

          <svg viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
            <defs>
              <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            {area && <path d={area} fill="url(#areaFill)" />}
            {line && <path d={line} fill="none" stroke="#3b82f6" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
          </svg>

          {hp && (
            <>
              <span
                className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-blue-500 bg-white"
                style={{ left: `${(hp[0] / W) * 100}%`, top: `${(hp[1] / height) * 100}%` }}
              />
              <div
                className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-center shadow-md"
                style={{ left: `clamp(48px, ${(hp[0] / W) * 100}%, calc(100% - 48px))`, top: `calc(${(hp[1] / height) * 100}% - 12px)` }}
              >
                <p className="text-[11px] text-slate-400">{getTitle(data[hover])}</p>
                <p className="text-sm font-semibold text-slate-900">{formatValue(values[hover])}</p>
              </div>
            </>
          )}
        </div>

        <div className="mt-2 flex">
          {data.map((row, i) => (
            <div key={i} className="flex-1 text-center">
              <p className={`text-[11px] leading-4 ${hover === i ? "font-semibold text-slate-900" : "text-slate-400"}`}>{getLabel(row)}</p>
              {getSubLabel && <p className="text-[10px] leading-3 text-slate-300">{getSubLabel(row)}</p>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Stacked bar chart for monthly data. */
function BarChart({ data, series, getLabel, getSubLabel, highlightIndex = -1, getExtra, height = 176 }) {
  const totals = data.map((row) => series.reduce((sum, s) => sum + (row[s.key] || 0), 0));
  const top = niceMax(Math.max(...totals, 0));
  const ticks = [1, 0.5, 0];

  return (
    <div className="flex gap-3">
      <div className="flex flex-col justify-between pb-9 text-[11px] tabular-nums text-slate-400" style={{ height: height + 36 }}>
        {ticks.map((t) => <span key={t} className="leading-none">{Math.round(top * t)}</span>)}
      </div>
      <div className="relative flex-1">
        <div className="relative" style={{ height }}>
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 border-t border-slate-100" style={{ bottom: `${t * 100}%` }} />
          ))}
          <div className="absolute inset-0 flex items-end gap-2">
            {data.map((row, index) => (
              <div key={index} className="group relative flex h-full flex-1 items-end justify-center">
                <div
                  className={`flex w-full max-w-[28px] flex-col-reverse overflow-hidden rounded-full ${index === highlightIndex ? "ring-2 ring-blue-200" : ""}`}
                  style={{ height: `${(totals[index] / top) * 100}%` }}
                >
                  {series.map((s) =>
                    row[s.key] ? <div key={s.key} className={s.color} style={{ height: `${(row[s.key] / totals[index]) * 100}%` }} /> : null
                  )}
                </div>
                <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md group-hover:block">
                  <p className="whitespace-nowrap font-semibold text-slate-900">{getExtra?.(row, "title") ?? getLabel(row)}</p>
                  {series.map((s) =>
                    row[s.key] ? (
                      <p key={s.key} className="mt-0.5 whitespace-nowrap text-slate-500">
                        {s.label}: <span className="font-medium text-slate-900">{row[s.key]}</span>
                      </p>
                    ) : null
                  )}
                  {getExtra?.(row, "detail") && <p className="mt-0.5 whitespace-nowrap text-slate-400">{getExtra(row, "detail")}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-2 flex gap-2">
          {data.map((row, index) => (
            <div key={index} className="flex-1 text-center">
              <p className={`text-[11px] leading-4 ${index === highlightIndex ? "font-semibold text-slate-900" : "text-slate-500"}`}>{getLabel(row)}</p>
              {getSubLabel && <p className="text-[10px] leading-4 text-slate-400">{getSubLabel(row)}</p>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Row of stats, each with a coloured underline bar and a delta chip (like Desktop/Tablet/Mobile). */
function StatStrip({ items }) {
  return (
    <div className="grid grid-cols-3 gap-4 border-t border-slate-100 pt-4">
      {items.map((s) => (
        <div key={s.label}>
          <p className="flex items-center gap-1.5 text-xs text-slate-500">{s.icon}{s.label}</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{s.value}</p>
          <div className={`mt-2 h-1.5 rounded-full ${s.color}`} />
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Today                                                               */
/* ------------------------------------------------------------------ */

function TodayCard({ data }) {
  const { attendance, workday } = data.today;
  const nowMinutes = minutesOf(data.time);
  const checkedIn = attendance?.checkIn;
  const checkedOut = attendance?.checkOut;
  const live = checkedIn && !checkedOut && nowMinutes != null ? Math.max(0, nowMinutes - minutesOf(checkedIn)) : null;
  const worked = live ?? attendance?.workedMinutes ?? 0;
  const required = attendance?.requiredWorkingMinutes;
  const status = statusOf(attendance);

  let headline, sub, tone = "bg-slate-100 text-slate-600", Icon = Hourglass;
  if (attendance) {
    Icon = checkedOut ? CheckCircle2 : Timer;
    tone = checkedOut ? "bg-emerald-50 text-emerald-600" : "bg-blue-50 text-blue-600";
    headline = checkedOut ? "Day complete" : "You’re checked in";
    sub = checkedOut ? `Checked out at ${formatTime(checkedOut)}` : "Remember to check out when you finish.";
  } else if (!workday.allowed) {
    Icon = CalendarDays;
    tone = "bg-violet-50 text-violet-600";
    headline = WORKDAY_REASONS[workday.reason] || "Not a working day";
    sub = workday.message || "No attendance is needed today.";
  } else {
    headline = "Not checked in yet";
    sub = workday.reason === "APPROVED_HALF_DAY_LEAVE" ? "You have approved half-day leave today." : "Check in to start your day.";
  }

  return (
    <Card>
      <div className="flex items-start gap-4">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${tone}`}><Icon size={20} /></span>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-slate-900">{headline}</h2>
            {status && <Pill className={STATUS[status].badge}>{STATUS[status].label}</Pill>}
            {attendance?.isSaturdayWfh && <Pill className="bg-slate-100 text-slate-600">Saturday WFH</Pill>}
          </div>
          <p className="mt-0.5 text-sm text-slate-500">{sub}</p>
        </div>
      </div>

      {attendance && (
        <div className="mt-5 space-y-5">
          <StatStrip
            items={[
              { label: "Check in", icon: <LogIn size={12} />, value: formatTime(checkedIn), color: "bg-amber-400" },
              { label: "Check out", icon: <LogOut size={12} />, value: checkedOut ? formatTime(checkedOut) : "—", color: "bg-sky-400" },
              { label: "Worked", icon: <Clock3 size={12} />, value: formatMinutes(worked), color: "bg-violet-500" },
            ]}
          />
          {required > 0 && (
            <div>
              <div className="mb-1.5 flex justify-between text-xs text-slate-500">
                <span>{worked >= required ? "Target reached" : `${formatMinutes(required - worked)} to go`}</span>
                <span className="tabular-nums">{formatMinutes(worked)} of {formatMinutes(required)}</span>
              </div>
              <ProgressBar value={worked} max={required} tone={worked >= required ? "bg-emerald-500" : "bg-blue-600"} />
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Holidays (styled like the post schedule)                            */
/* ------------------------------------------------------------------ */

function HolidaysCard({ holidays, today }) {
  const [selected, setSelected] = useState(0);
  const [offset, setOffset] = useState(0);
  const visible = holidays.slice(offset, offset + 5);
  const current = holidays[selected];

  return (
    <Card
      title="Upcoming holidays"
      subtitle="Plan your leave around them"
      action={
        <span className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600">
          <CalendarDays size={14} /> {formatDate(today, { month: "short", year: "numeric" })}
        </span>
      }
    >
      {holidays.length === 0 ? (
        <Empty>No upcoming holidays.</Empty>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Previous" disabled={offset === 0} onClick={() => setOffset(offset - 1)}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-blue-200 text-blue-600 disabled:opacity-30">
              <ChevronLeft size={14} />
            </button>
            <div className="grid flex-1 grid-cols-5 gap-2">
              {visible.map((h, i) => {
                const index = offset + i;
                const active = index === selected;
                return (
                  <button key={h.id} type="button" onClick={() => setSelected(index)}
                    className={`rounded-xl border py-2 text-center transition ${active ? "border-blue-200 bg-blue-50" : "border-slate-200 hover:bg-slate-50"}`}>
                    <p className={`text-[11px] ${active ? "font-semibold text-blue-600" : "text-slate-500"}`}>{formatDate(h.dateKey, { weekday: "short" })}</p>
                    <p className={`text-lg font-semibold leading-6 ${active ? "text-blue-600" : "text-slate-800"}`}>{utcDate(h.dateKey).getUTCDate()}</p>
                  </button>
                );
              })}
            </div>
            <button type="button" aria-label="Next" disabled={offset + 5 >= holidays.length} onClick={() => setOffset(offset + 1)}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-blue-200 text-blue-600 disabled:opacity-30">
              <ChevronRight size={14} />
            </button>
          </div>

          {current && (
            <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/60 p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-slate-900">{current.name}</p>
                <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-blue-600">{relativeDay(current.dateKey, today)}</span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {formatDate(current.dateKey, { weekday: "long", day: "numeric", month: "long" })}
              </p>
              {current.description && <p className="mt-2 text-xs text-slate-500">{current.description}</p>}
            </div>
          )}
        </>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Personal view                                                       */
/* ------------------------------------------------------------------ */

function PersonalView({ data }) {
  const p = data.personal;
  const a = p.attendanceSummary;
  const l = p.leaveSummary;
  const balance = p.leaveBalance;
  const today = data.date;
  const [mode, setMode] = useState("Mode");

  const required = [data.today.attendance, ...p.recentAttendance].find((r) => r?.requiredWorkingMinutes > 0)?.requiredWorkingMinutes;
  const hasMonthly = p.monthlyAttendance.some((m) => m.records || m.leaveDays);
  const leaveUsedPct = balance.total > 0 ? (balance.used / balance.total) * 100 : 0;
  const onTimePct = a.totalRecords ? Math.round((a.present / a.totalRecords) * 100) : 0;
  const totalHours = formatMinutes(a.totalWorkedMinutes);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Days attended" value={a.totalRecords} footer="Last 14 days" icon={UserCheck} />
        <Kpi label="On time" value={a.present} pill={`${onTimePct}%`} pillTone={onTimePct >= 80 ? "good" : "warn"} footer="of attended days" icon={CheckCircle2} tone="bg-emerald-50 text-emerald-600" />
        <Kpi label="Late" value={a.late} pill={a.late ? "Late" : "None"} pillTone={a.late ? "warn" : "good"} footer="Checked in after start" icon={Clock3} tone="bg-amber-50 text-amber-600" />
        <Kpi label="Half days" value={a.halfDay} pill={a.halfDay ? "Review" : "None"} pillTone={a.halfDay ? "bad" : "good"} footer={`${a.lateArrivalHalfDays} late · ${a.earlyCheckoutHalfDays} early out`} icon={AlertTriangle} tone="bg-orange-50 text-orange-600" />
        <Kpi label="Average day" value={formatMinutes(a.averageWorkedMinutes)} footer="Per attendance record" icon={Timer} tone="bg-sky-50 text-sky-600" />
        <Kpi label="Leave balance" value={`${balance.balance.toFixed(1)} d`} pill={`${Math.round(leaveUsedPct)}% used`} pillTone={leaveUsedPct > 90 ? "bad" : "neutral"} footer={`${balance.used.toFixed(1)} of ${balance.total.toFixed(1)} in ${balance.year}`} icon={Wallet} tone="bg-violet-50 text-violet-600" />
      </div>

      {a.incomplete > (data.today.attendance && !data.today.attendance.checkOut ? 1 : 0) && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <p>You have records without a check-out in the last 14 days. Ask HR for an attendance correction so your hours and leave stay accurate.</p>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">Hours worked</p>
              <div className="mt-1 flex items-center gap-2">
                <p className="text-2xl font-semibold tabular-nums text-slate-900">{totalHours}</p>
                <DeltaPill tone="neutral">{a.completed} days</DeltaPill>
                <span className="text-xs text-slate-400">last 14 days</span>
              </div>
            </div>
            <span className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600">Daily</span>
          </div>
          <AreaChart
            data={p.dailyAttendance}
            getValue={(d) => d.workedMinutes || 0}
            getLabel={(row) => `${formatDate(row.date, { month: "short", day: "numeric" }).replace(/^(\d+)\s(\w+)$/, "$2 $1")}`.slice(0, 6)}
            formatTick={(v) => `${Math.round(v / 60)}h`}
            formatValue={formatMinutes}
            getTitle={(row) => formatDate(row.date, { day: "numeric", month: "short", year: "numeric" })}
            reference={required ? { value: required, label: `Target ${formatMinutes(required)}` } : undefined}
          />
        </Card>

        <Card title="Work mode" subtitle="Last 14 days">
          <div className="mb-5">
            <PillTabs items={["Mode", "Days", "Leave"]} value={mode} onChange={setMode} />
          </div>
          {mode === "Mode" && (
            <RankBars rows={[
              { label: "Office", value: a.office, color: "bg-blue-600" },
              { label: "Web", value: a.web, color: "bg-sky-400" },
              { label: "Saturday WFH", value: a.saturdayWfh, color: "bg-violet-500" },
            ]} />
          )}
          {mode === "Days" && (
            <RankBars rows={[
              { label: "On time", value: a.present, color: "bg-emerald-500" },
              { label: "Late", value: a.late, color: "bg-amber-400" },
              { label: "Half day", value: a.halfDay, color: "bg-orange-500" },
              { label: "No check-out", value: a.incomplete, color: "bg-rose-400" },
            ]} />
          )}
          {mode === "Leave" && (
            <RankBars rows={[
              { label: "Pending", value: l.pending, color: "bg-amber-400" },
              { label: "Approved", value: l.approved, color: "bg-emerald-500" },
              { label: "Rejected", value: l.rejected, color: "bg-rose-400" },
              { label: "Cancelled", value: l.cancelled, color: "bg-slate-300" },
            ]} />
          )}
          <p className="mt-5 flex justify-between border-t border-slate-100 pt-4 text-sm">
            <span className="text-slate-500">Leave auto-deducted</span>
            <span className={`font-semibold tabular-nums ${a.halfDayLeaveDeducted > 0 ? "text-rose-600" : "text-slate-900"}`}>{a.halfDayLeaveDeducted.toFixed(1)} days</span>
          </p>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <TodayCard data={data} />
          <Card
            title="Monthly attendance"
            subtitle={`${formatDate(`${data.range.monthly.startMonth}-01`, { month: "short", year: "numeric" })} – ${formatDate(`${data.range.monthly.endMonth}-01`, { month: "short", year: "numeric" })}`}
            action={<Legend items={ATTENDANCE_SERIES} />}
          >
            {hasMonthly ? (
              <BarChart
                data={p.monthlyAttendance}
                series={ATTENDANCE_SERIES}
                getLabel={(row) => row.label.split(" ")[0]}
                getSubLabel={(row) => row.label.split(" ")[1]}
                highlightIndex={p.monthlyAttendance.length - 1}
                getExtra={(row, kind) => kind === "title" ? row.label : `Avg ${formatMinutes(row.averageWorkedMinutes)}${row.leaveDays ? ` · ${row.leaveDays} leave days` : ""}`}
              />
            ) : (
              <Empty>Monthly attendance will appear as records build up.</Empty>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <HolidaysCard holidays={data.upcomingHolidays} today={today} />
          <Card title="Recent leave requests">
            {p.recentLeaveRequests.length === 0 ? (
              <Empty>No leave requests yet.</Empty>
            ) : (
              <ul className="-my-2 divide-y divide-slate-100">
                {p.recentLeaveRequests.slice(0, 4).map((leave) => (
                  <li key={leave.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">{leaveRange(leave)}</p>
                      <p className="truncate text-xs text-slate-500">
                        {leave.duration === "half_day" ? "Half day" : `${leave.days} day${leave.days === 1 ? "" : "s"}`}
                        {leave.reason ? ` · ${leave.reason}` : ""}
                      </p>
                    </div>
                    <Pill className={LEAVE_STATUS[leave.status] || LEAVE_STATUS.cancelled}>{leave.status}</Pill>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Card title="Recent attendance" subtitle="Your last 10 records">
        {p.recentAttendance.length === 0 ? (
          <Empty>No attendance records yet.</Empty>
        ) : (
          <div className="-mx-5 -mb-5 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-xs text-slate-400">
                <tr className="border-y border-slate-100">
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">In</th>
                  <th className="px-3 py-3 font-medium">Out</th>
                  <th className="px-3 py-3 font-medium">Worked</th>
                  <th className="px-5 py-3 font-medium">Mode</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {p.recentAttendance.map((record) => {
                  const status = statusOf(record);
                  const open = !record.checkOut;
                  return (
                    <tr key={record.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-medium text-slate-800">{formatDate(record.dateKey, { weekday: "short", day: "2-digit", month: "short" })}</td>
                      <td className="px-3 py-3"><Pill className={STATUS[status].badge}>{STATUS[status].label}</Pill></td>
                      <td className="px-3 py-3 tabular-nums">{formatTime(record.checkIn)}</td>
                      <td className="px-3 py-3 tabular-nums">
                        {open ? (
                          <span className={record.dateKey === today ? "text-blue-600" : "font-medium text-amber-700"}>{record.dateKey === today ? "Working" : "Missing"}</span>
                        ) : formatTime(record.checkOut)}
                      </td>
                      <td className="px-3 py-3 tabular-nums">{formatMinutes(record.workedMinutes)}</td>
                      <td className="px-5 py-3 capitalize text-slate-600">{record.isSaturdayWfh ? "Saturday WFH" : record.attendanceType || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Team / company view                                                 */
/* ------------------------------------------------------------------ */

function OrgView({ analytics, kind, today }) {
  const isCompany = kind === "company";
  const summary = isCompany ? analytics.teamAttendance : analytics.summary;
  const leave = analytics.leaveSummary;
  const records = summary.present + summary.late + summary.halfDay;
  const averageMinutes = records ? summary.totalWorkedMinutes / records : 0;
  const coverage = summary.totalEmployees ? Math.round((summary.employeesWithAttendance / summary.totalEmployees) * 100) : 0;
  const pct = (n) => (records ? `${Math.round((n / records) * 100)}%` : "—");
  const scope = isCompany ? "company" : "team";
  const [leaveTab, setLeaveTab] = useState("Status");

  const actions = [
    { label: "Leave requests to review", value: analytics.pendingLeaveApprovals, icon: CalendarClock },
    ...(isCompany
      ? [
          { label: "Attendance corrections", value: analytics.pendingAttendanceCorrections, icon: FileClock },
          { label: "Late-arrival approvals", value: analytics.pendingLateApprovals, icon: Clock3 },
        ]
      : []),
  ];

  const palette = ["bg-blue-600", "bg-sky-400", "bg-violet-500", "bg-orange-400", "bg-emerald-500"];

  return (
    <div className="space-y-5">
      <div className={`grid gap-3 ${actions.length > 1 ? "sm:grid-cols-3" : "sm:grid-cols-1"}`}>
        {actions.map((item) => (
          <div key={item.label} className={`flex items-center justify-between rounded-2xl border p-4 ${item.value > 0 ? "border-amber-200 bg-amber-50" : "border-slate-200/80 bg-white"}`}>
            <div>
              <p className="text-xs font-medium text-slate-500">{item.label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{item.value}</p>
              <p className="text-xs text-slate-400">{item.value > 0 ? "Waiting for action" : "All caught up"}</p>
            </div>
            <item.icon size={22} className={item.value > 0 ? "text-amber-600" : "text-slate-300"} />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <Kpi label={isCompany ? "Employees" : "Team size"} value={summary.totalEmployees} pill={`${coverage}%`} pillTone="neutral" footer="with records" icon={Users} />
        <Kpi label="On time" value={summary.present} pill={pct(summary.present)} pillTone="good" footer="Records, last 14 days" icon={CheckCircle2} tone="bg-emerald-50 text-emerald-600" />
        <Kpi label="Late" value={summary.late} pill={pct(summary.late)} pillTone="warn" footer="of records" icon={Clock3} tone="bg-amber-50 text-amber-600" />
        <Kpi label="Half days" value={summary.halfDay} pill={pct(summary.halfDay)} pillTone={summary.halfDay ? "bad" : "good"} footer="of records" icon={AlertTriangle} tone="bg-orange-50 text-orange-600" />
        <Kpi label="Not checked out" value={summary.incomplete} footer="Includes people working today" icon={LogOut} tone="bg-yellow-50 text-yellow-700" />
        <Kpi label="Average day" value={formatMinutes(averageMinutes)} footer="Per attendance record" icon={Timer} tone="bg-sky-50 text-sky-600" />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="mb-4">
            <p className="text-xs text-slate-500">Daily {scope} attendance</p>
            <div className="mt-1 flex items-center gap-2">
              <p className="text-2xl font-semibold tabular-nums text-slate-900">{records}</p>
              <span className="text-xs text-slate-400">records, last 14 days</span>
            </div>
          </div>
          <AreaChart
            data={analytics.dailyAttendance}
            getValue={(d) => d.records || 0}
            getLabel={(row) => utcDate(row.date).getUTCDate()}
            getSubLabel={(row) => formatDate(row.date, { weekday: "narrow" })}
            formatValue={(v) => `${v} records`}
            getTitle={(row) => formatDate(row.date, { weekday: "short", day: "numeric", month: "short" })}
            reference={summary.totalEmployees ? { value: summary.totalEmployees, label: `${summary.totalEmployees} employees` } : undefined}
          />
        </Card>

        <Card title="Leave requests" subtitle={`Across the ${scope}`}>
          <div className="mb-5">
            <PillTabs items={["Status", "Type"]} value={leaveTab} onChange={setLeaveTab} />
          </div>
          {leaveTab === "Status" ? (
            <RankBars rows={[
              { label: "Pending", value: leave.pending, color: "bg-amber-400" },
              { label: "Approved", value: leave.approved, color: "bg-emerald-500" },
              { label: "Rejected / cancelled", value: leave.rejected + leave.cancelled, color: "bg-slate-300" },
            ]} />
          ) : (
            <RankBars rows={[
              { label: "Full day", value: leave.fullDayRequests, color: "bg-blue-600" },
              { label: "Half day", value: leave.halfDayRequests, color: "bg-sky-400" },
            ]} />
          )}
          <p className="mt-5 flex justify-between border-t border-slate-100 pt-4 text-sm">
            <span className="text-slate-500">Approved days</span>
            <span className="font-semibold tabular-nums text-slate-900">{leave.totalApprovedDays}</span>
          </p>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card title={`Monthly ${scope} attendance`} subtitle="Records per month" className="xl:col-span-2" action={<Legend items={ATTENDANCE_SERIES} />}>
          <BarChart
            data={analytics.monthlyAttendance}
            series={ATTENDANCE_SERIES}
            getLabel={(row) => row.label.split(" ")[0]}
            getSubLabel={(row) => row.label.split(" ")[1]}
            highlightIndex={analytics.monthlyAttendance.length - 1}
            getExtra={(row, k) => (k === "title" ? row.label : `Avg ${formatMinutes(row.averageWorkedMinutes)} per record`)}
          />
        </Card>

        <Card title="Departments" subtitle="Employees by department">
          {analytics.departments.length === 0 ? (
            <Empty>No departments assigned.</Empty>
          ) : (
            <RankBars rows={analytics.departments.slice(0, 8).map((d, i) => ({ label: d.departmentName, value: d.employees, color: palette[i % palette.length] }))} />
          )}
          {isCompany && (
            <div className="mt-5 grid grid-cols-4 gap-2 border-t border-slate-100 pt-4 text-center">
              {Object.entries(analytics.roleCounts).map(([role, count]) => (
                <div key={role}>
                  <p className="text-base font-semibold tabular-nums text-slate-900">{count}</p>
                  <p className="text-[11px] capitalize text-slate-500">{role === "hr" ? "HR" : `${role}s`}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {!isCompany && (
        <Card
          title="Leave requests waiting for you"
          subtitle={
            analytics.pendingLeaveApprovals > analytics.pendingLeaveRequests.length
              ? `Showing ${analytics.pendingLeaveRequests.length} of ${analytics.pendingLeaveApprovals}`
              : "Review these so people can plan their time off"
          }
        >
          {analytics.pendingLeaveRequests.length === 0 ? (
            <Empty>Nothing to approve right now.</Empty>
          ) : (
            <ul className="-my-3 divide-y divide-slate-100">
              {analytics.pendingLeaveRequests.map((l2) => (
                <li key={l2.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800">
                      {l2.employeeName || "Employee"}
                      {l2.employeeCode && <span className="ml-2 text-xs font-normal text-slate-400">{l2.employeeCode}</span>}
                    </p>
                    <p className="truncate text-xs text-slate-500">{l2.reason || "No reason given"}</p>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <span className="tabular-nums text-slate-700">{leaveRange(l2)}</span>
                    <Pill className="bg-slate-100 text-slate-600">{l2.duration === "half_day" ? "Half day" : `${l2.days} d`}</Pill>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

function Skeleton() {
  return (
    <div className="space-y-5" aria-busy="true">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-100" />)}
      </div>
      <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />
    </div>
  );
}

export default function DashboardClient({ endpoint = DEFAULT_ENDPOINT }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("me");
  const abortRef = useRef(null);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(endpoint, { cache: "no-store", signal: controller.signal });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Could not load the dashboard.");
      setData(result);
    } catch (err) {
      if (err.name === "AbortError") return;
      setError(err.message || "Something went wrong. Try refreshing.");
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 5 * 60 * 1000);
    return () => {
      clearInterval(timer);
      abortRef.current?.abort();
    };
  }, [load]);

  const tabs = useMemo(() => {
    if (!data) return [];
    return [
      { value: "me", label: "My overview", icon: UserCheck },
      ...(data.team ? [{ value: "team", label: "My team", icon: Users }] : []),
      ...(data.company ? [{ value: "company", label: "Company", icon: Building2 }] : []),
    ];
  }, [data]);

  const firstName = data?.employee?.name?.split(" ")[0] || "";

  return (
    <div className="min-h-screen bg-slate-50/70">
      <div className="mx-auto max-w-[1500px] space-y-5 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {data ? `${greeting(data.time)}, ${firstName}` : "Dashboard"}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {data
                ? `${formatDate(data.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}${data.employee.employeeCode ? ` · ${data.employee.employeeCode}` : ""}`
                : "Your attendance, leave and team activity."}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {data && (
              <span className="hidden text-xs text-slate-400 sm:inline">
                Updated {new Date(data.generatedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
              </span>
            )}
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <span className="flex-1">{error}</span>
            <button type="button" onClick={load} className="font-semibold underline">Try again</button>
          </div>
        )}

        {tabs.length > 1 && (
          <div role="tablist" className="flex flex-wrap gap-2">
            {tabs.map((item) => (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={tab === item.value}
                onClick={() => setTab(item.value)}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition ${
                  tab === item.value ? "border-blue-200 bg-blue-50 text-blue-600" : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                }`}
              >
                <item.icon size={15} />
                {item.label}
              </button>
            ))}
          </div>
        )}

        {!data && loading ? (
          <Skeleton />
        ) : data ? (
          <div className={loading ? "opacity-70 transition-opacity" : "transition-opacity"}>
            {tab === "me" && <PersonalView data={data} />}
            {tab === "team" && data.team && <OrgView analytics={data.team} kind="team" today={data.date} />}
            {tab === "company" && data.company && <OrgView analytics={data.company} kind="company" today={data.date} />}
          </div>
        ) : null}
      </div>
    </div>
  );
}