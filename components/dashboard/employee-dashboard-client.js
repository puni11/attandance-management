"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, Building2, CalendarClock, CalendarDays, CheckCircle2, ChevronLeft,
  ChevronRight, Clock3, FileClock, Hourglass, LogIn, LogOut, RefreshCw, Timer,
  UserCheck, Users, Wallet,
} from "lucide-react";
import AttendanceClient from "../attendance/attendance-client";

/* ------------------------------------------------------------------ */
/* Design tokens                                                       */
/* Soft pastel surfaces, light-weight numerals, dark round actions.    */
/* ------------------------------------------------------------------ */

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
  soft: "#F5F4F0",
};

const CHIP_TONES = {
  good: "bg-[#D5E8CF] text-[#3F6B35]",
  warn: "bg-[#F7E3A8] text-[#7A5A10]",
  bad: "bg-[#F6CFC0] text-[#9A3B1E]",
  neutral: "bg-white/70 text-[#5b5b55]",
};

const DEFAULT_ENDPOINT = "/api/dashboard/summary";

const STATUS = {
  present: { label: "On time", badge: "bg-[#D5E8CF] text-[#3F6B35]" },
  late: { label: "Late", badge: "bg-[#F7E3A8] text-[#7A5A10]" },
  half_day: { label: "Half day", badge: "bg-[#F6CFC0] text-[#9A3B1E]" },
};

const LEAVE_STATUS = {
  pending: "bg-[#F7E3A8] text-[#7A5A10]",
  approved: "bg-[#D5E8CF] text-[#3F6B35]",
  rejected: "bg-[#F6CFC0] text-[#9A3B1E]",
  cancelled: "bg-black/5 text-[#5b5b55]",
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
  { key: "present", label: "On time", color: "bg-[#8FB28A]" },
  { key: "late", label: "Late", color: "bg-[#E7C46B]" },
  { key: "halfDay", label: "Half day", color: "bg-[#E8A27C]" },
];

const ATT_GRID = "md:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_1fr]";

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
function smoothPath(pts) {
  let d = "";
  pts.forEach((p, i) => {
    if (i === 0) {
      d = `M${p[0]},${p[1]}`;
      return;
    }
    const prev = pts[i - 1];
    const cx = (prev[0] + p[0]) / 2;
    d += ` C${cx},${prev[1]} ${cx},${p[1]} ${p[0]},${p[1]}`;
  });
  return d;
}
const opts = (list) => list.map((value) => ({ value, label: value }));

/* ------------------------------------------------------------------ */
/* Building blocks                                                     */
/* ------------------------------------------------------------------ */

function Card({ tone = "white", className = "", children }) {
  return (
    <section className={`h-full rounded-[28px] p-5 sm:p-6 ${className}`} style={{ background: TONES[tone] }}>
      {children}
    </section>
  );
}

function Dot({ color = "#8FB28A", children }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-[#55554f]">
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />
      {children}
    </span>
  );
}

function RoundIcon({ icon: Icon }) {
  return (
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/80 ${INK}`}>
      <Icon size={18} strokeWidth={1.9} />
    </span>
  );
}

function CardHead({ label, color, subtitle, right }) {
  return (
    <header className="mb-5 flex items-start justify-between gap-3">
      <div>
        <Dot color={color}>{label}</Dot>
        {subtitle && <p className={`mt-1 pl-4 text-xs ${MUTED}`}>{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}

function Chip({ tone = "neutral", children }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${CHIP_TONES[tone]}`}>
      {children}
    </span>
  );
}

function Pill({ className, children }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${className}`}>
      {children}
    </span>
  );
}

function Segmented({ items, value, onChange }) {
  return (
    <div role="tablist" className="inline-flex max-w-full overflow-x-auto rounded-full bg-black/[0.06] p-1">
      {items.map((item) => {
        const active = value === item.value;
        const Icon = item.icon;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#1C1C1E]/40 ${
              active ? "bg-white text-[#1C1C1E] shadow-[0_1px_3px_rgba(0,0,0,0.08)]" : "text-[#85857d] hover:text-[#1C1C1E]"
            }`}
          >
            {Icon && <Icon size={15} />}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

function ProgressBar({ value, max, tone = "bg-[#6E9A5B]" }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-black/[0.07]">
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function Empty({ children }) {
  return <p className={`py-8 text-center text-sm ${MUTED}`}>{children}</p>;
}

function Legend({ items }) {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5 text-xs text-[#55554f]">
          <span className={`h-2 w-2 rounded-full ${item.color}`} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

function Kpi({ label, value, chip, chipTone, footer, icon: Icon, tone = "white" }) {
  return (
    <div className="flex flex-col rounded-[26px] p-4 sm:p-5" style={{ background: TONES[tone] }}>
      <span className="flex items-center gap-2 text-sm text-[#55554f]">
        <Icon size={16} strokeWidth={1.9} />
        {label}
      </span>
      <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1">
        <p className={`text-3xl font-light tabular-nums tracking-tight ${INK}`}>{value}</p>
        {chip && <Chip tone={chipTone}>{chip}</Chip>}
      </div>
      <p className={`mt-1 truncate text-xs ${MUTED}`}>{footer}</p>
    </div>
  );
}

function ListRow({ icon: Icon, tone = "lavender", title, subtitle, trailing, surface = "white" }) {
  return (
    <div className="flex items-center gap-3 rounded-[22px] p-3.5" style={{ background: TONES[surface] }}>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${INK}`} style={{ background: TONES[tone] }}>
        <Icon size={18} strokeWidth={1.9} />
      </span>
      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm font-medium ${INK}`}>{title}</p>
        {subtitle && <p className={`truncate text-xs ${MUTED}`}>{subtitle}</p>}
      </div>
      {trailing}
    </div>
  );
}

/** Ranked list with soft rounded bars. */
function RankBars({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1.5 flex justify-between text-sm">
            <span className={`font-medium ${INK}`}>{r.label}</span>
            <span className="tabular-nums text-[#6f6f68]">{r.value}</span>
          </div>
          <ProgressBar value={r.value} max={max} tone={r.color} />
        </li>
      ))}
    </ul>
  );
}

/** Small trend line used inside the Today card. */
function Sparkline({ values, width = 140, height = 56, color = "#6E9A5B" }) {
  const max = Math.max(...values, 1);
  const span = Math.max(values.length - 1, 1);
  const pts = values.map((v, i) => [2 + (i * (width - 4)) / span, 6 + (1 - v / max) * (height - 12)]);
  const last = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-14 w-[140px]" aria-hidden="true">
      <path d={smoothPath(pts)} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      {last && <circle cx={last[0]} cy={last[1]} r="3.5" fill="#fff" stroke={color} strokeWidth="2" />}
    </svg>
  );
}

/** Smooth line chart: the latest point is highlighted, hover shows a dark tooltip. */
function AreaChart({ data, getValue, getLabel, getTitle, formatValue = (v) => v, reference, height = 180, color = "#8C9FD4" }) {
  const gid = useId().replace(/:/g, "");
  const [hover, setHover] = useState(null);
  const values = data.map(getValue);
  const top = niceMax(Math.max(reference?.value || 0, ...values, 0));
  const W = 1000;
  const pad = 14;
  const step = data.length > 1 ? W / (data.length - 1) : W;
  const yOf = (v) => pad + (1 - v / top) * (height - pad * 2);
  const pts = values.map((v, i) => [i * step, yOf(v)]);
  const line = smoothPath(pts);
  const area = pts.length ? `${line} L${pts[pts.length - 1][0]},${height} L0,${height} Z` : "";
  const activeIndex = hover ?? data.length - 1;
  const ap = pts[activeIndex];
  const every = Math.max(1, Math.ceil(data.length / 6));

  return (
    <div className="px-3">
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
        {reference?.value > 0 && (
          <div className="absolute inset-x-0 border-t border-dashed border-black/20" style={{ top: `${(yOf(reference.value) / height) * 100}%` }}>
            <span className="absolute right-0 -top-5 text-[11px] text-[#6f6f68]">{reference.label}</span>
          </div>
        )}

        <svg viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          {area && <path d={area} fill={`url(#${gid})`} />}
          {line && <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
        </svg>

        {ap && (
          <span
            className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] bg-white"
            style={{ left: `${(ap[0] / W) * 100}%`, top: `${(ap[1] / height) * 100}%`, borderColor: color }}
          />
        )}

        {hover != null && ap && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-xl bg-[#1C1C1E] px-3 py-1.5 text-center text-white shadow-lg"
            style={{ left: `clamp(48px, ${(ap[0] / W) * 100}%, calc(100% - 48px))`, top: `calc(${(ap[1] / height) * 100}% - 14px)` }}
          >
            <p className="text-[11px] text-white/60">{getTitle(data[hover])}</p>
            <p className="text-sm font-medium">{formatValue(values[hover])}</p>
          </div>
        )}
      </div>

      <div className="relative mt-3 h-4">
        {data.map((row, i) =>
          i % every === 0 ? (
            <span
              key={i}
              className="absolute -translate-x-1/2 whitespace-nowrap text-[11px] text-[#6f6f68]"
              style={{ left: `${data.length > 1 ? (i / (data.length - 1)) * 100 : 0}%` }}
            >
              {getLabel(row)}
            </span>
          ) : null
        )}
      </div>
    </div>
  );
}

/** Stacked pill bars for monthly data. */
function BarChart({ data, series, getLabel, getSubLabel, highlightIndex = -1, getExtra, height = 170 }) {
  const totals = data.map((row) => series.reduce((sum, s) => sum + (row[s.key] || 0), 0));
  const top = niceMax(Math.max(...totals, 0));

  return (
    <div>
      <div className="flex items-end gap-2 border-b border-black/[0.07] sm:gap-3" style={{ height }}>
        {data.map((row, index) => (
          <div key={index} className="group relative flex h-full flex-1 items-end justify-center">
            <div
              className={`flex w-full max-w-[30px] flex-col-reverse overflow-hidden rounded-full ${index === highlightIndex ? "ring-4 ring-black/[0.06]" : ""}`}
              style={{ height: `${(totals[index] / top) * 100}%` }}
            >
              {series.map((s) =>
                row[s.key] ? <div key={s.key} className={s.color} style={{ height: `${(row[s.key] / totals[index]) * 100}%` }} /> : null
              )}
            </div>
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 rounded-xl bg-[#1C1C1E] px-3 py-2 text-xs text-white shadow-lg group-hover:block">
              <p className="whitespace-nowrap font-medium">{getExtra?.(row, "title") ?? getLabel(row)}</p>
              {series.map((s) =>
                row[s.key] ? (
                  <p key={s.key} className="mt-0.5 whitespace-nowrap text-white/70">
                    {s.label}: <span className="font-medium text-white">{row[s.key]}</span>
                  </p>
                ) : null
              )}
              {getExtra?.(row, "detail") && <p className="mt-0.5 whitespace-nowrap text-white/50">{getExtra(row, "detail")}</p>}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-3">
        {data.map((row, index) => (
          <div key={index} className="flex-1 text-center">
            <p className={`text-[11px] leading-4 ${index === highlightIndex ? "font-semibold text-[#1C1C1E]" : "text-[#6f6f68]"}`}>{getLabel(row)}</p>
            {getSubLabel && <p className="text-[10px] leading-4 text-[#a5a59d]">{getSubLabel(row)}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Today                                                               */
/* ------------------------------------------------------------------ */

function TodayCard({ data, trend }) {
  const { attendance, workday } = data.today;
  const nowMinutes = minutesOf(data.time);
  const checkedIn = attendance?.checkIn;
  const checkedOut = attendance?.checkOut;
  const live = checkedIn && !checkedOut && nowMinutes != null ? Math.max(0, nowMinutes - minutesOf(checkedIn)) : null;
  const worked = live ?? attendance?.workedMinutes ?? 0;
  const required = attendance?.requiredWorkingMinutes;
  const status = statusOf(attendance);

  let headline, sub, Icon = Hourglass;
  if (attendance) {
    Icon = checkedOut ? CheckCircle2 : Timer;
    headline = checkedOut ? "Day complete" : "You’re checked in";
    sub = checkedOut ? `Checked out at ${formatTime(checkedOut)}` : "Remember to check out when you finish.";
  } else if (!workday.allowed) {
    Icon = CalendarDays;
    headline = WORKDAY_REASONS[workday.reason] || "Not a working day";
    sub = workday.message || "No attendance is needed today.";
  } else {
    headline = "Not checked in yet";
    sub = workday.reason === "APPROVED_HALF_DAY_LEAVE" ? "You have approved half-day leave today." : "Check in to start your day.";
  }

  const tiles = attendance
    ? [
        { icon: LogIn, value: formatTime(checkedIn), label: "Check in" },
        { icon: LogOut, value: checkedOut ? formatTime(checkedOut) : "—", label: "Check out" },
        { icon: Clock3, value: required > 0 ? (worked >= required ? "Reached" : formatMinutes(required - worked)) : "—", label: required > 0 && worked < required ? "To go" : "Target" },
      ]
    : [];

  return (
    <Card tone="cream">
      <CardHead label="Today" color="#7FA06B" right={<RoundIcon icon={Icon} />} />

      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          {attendance ? (
            <p className={`text-5xl font-light tabular-nums tracking-tight sm:text-6xl ${INK}`}>
              {formatMinutes(worked)}
              {required > 0 && <span className="ml-2 text-xl text-[#6f7a5c]">/ {formatMinutes(required)}</span>}
            </p>
          ) : (
            <p className={`text-3xl font-light leading-tight tracking-tight sm:text-4xl ${INK}`}>{headline}</p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {attendance && <span className={`text-sm font-medium ${INK}`}>{headline}</span>}
            {status && <Pill className={STATUS[status].badge}>{STATUS[status].label}</Pill>}
            {attendance?.isSaturdayWfh && <Pill className="bg-white/70 text-[#5b5b55]">Saturday WFH</Pill>}
          </div>
          <p className="mt-1 text-sm text-[#6f7a5c]">{sub}</p>
        </div>

        {trend?.length > 1 && (
          <div className="hidden shrink-0 rounded-[24px] bg-white/45 px-4 py-3 md:block lg:hidden 2xl:block">
            <Sparkline values={trend} />
            <p className="text-center text-[11px] text-[#6f7a5c]">Last 14 days</p>
          </div>
        )}
      </div>

      {attendance && (
        <>
          <div className="mt-6 grid grid-cols-3 gap-2.5">
            {tiles.map((t) => (
              <div key={t.label} className="rounded-2xl bg-white/70 p-3">
                <t.icon size={15} className="text-[#6f7a5c]" />
                <p className={`mt-2 text-sm font-medium tabular-nums sm:text-base ${INK}`}>{t.value}</p>
                <p className="text-[11px] text-[#85857d]">{t.label}</p>
              </div>
            ))}
          </div>
          {required > 0 && (
            <div className="mt-4">
              <ProgressBar value={worked} max={required} tone={worked >= required ? "bg-[#6E9A5B]" : "bg-[#1C1C1E]"} />
            </div>
          )}
        </>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Holidays                                                            */
/* ------------------------------------------------------------------ */

function HolidaysCard({ holidays, today }) {
  const [selected, setSelected] = useState(0);
  const [offset, setOffset] = useState(0);
  const visible = holidays.slice(offset, offset + 5);
  const current = holidays[selected];

  return (
    <Card tone="cream">
      <CardHead
        label="Upcoming holidays"
        color="#D9B64E"
        subtitle="Plan your time off around them"
        right={
          <Chip tone="neutral">
            <CalendarDays size={13} className="mr-1.5" />
            {formatDate(today, { month: "short", year: "numeric" })}
          </Chip>
        }
      />

      {holidays.length === 0 ? (
        <Empty>No upcoming holidays.</Empty>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous holidays"
              disabled={offset === 0}
              onClick={() => setOffset(offset - 1)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/80 text-[#1C1C1E] disabled:opacity-30"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="grid flex-1 grid-cols-5 gap-2">
              {visible.map((h, i) => {
                const index = offset + i;
                const active = index === selected;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setSelected(index)}
                    className={`rounded-2xl py-2.5 text-center transition-colors ${active ? "bg-[#1C1C1E] text-white" : "bg-white/70 text-[#1C1C1E] hover:bg-white"}`}
                  >
                    <p className={`text-[11px] ${active ? "text-white/70" : "text-[#85857d]"}`}>{formatDate(h.dateKey, { weekday: "short" })}</p>
                    <p className="text-lg font-light leading-6">{utcDate(h.dateKey).getUTCDate()}</p>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              aria-label="Next holidays"
              disabled={offset + 5 >= holidays.length}
              onClick={() => setOffset(offset + 1)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/80 text-[#1C1C1E] disabled:opacity-30"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {current && (
            <div className="mt-4 rounded-[22px] bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <p className={`text-base font-medium ${INK}`}>{current.name}</p>
                <Chip tone="warn">{relativeDay(current.dateKey, today)}</Chip>
              </div>
              <p className={`mt-1 text-sm ${MUTED}`}>{formatDate(current.dateKey, { weekday: "long", day: "numeric", month: "long" })}</p>
              {current.description && <p className={`mt-2 text-sm ${MUTED}`}>{current.description}</p>}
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
  const trend = p.dailyAttendance.map((d) => d.workedMinutes || 0);

  return (
    <div className="space-y-4 sm:space-y-5">
     
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-12">
        <div className="lg:col-span-4">
        <AttendanceClient isDash={true} />
          </div>
        <div className="lg:col-span-4">
           
          <TodayCard data={data} trend={trend} />
        </div>

        <div className="lg:col-span-4">
          <Card tone="sky">
            <CardHead label="Hours worked" color="#8C9FD4" right={<RoundIcon icon={Clock3} />} />
            <p className={`text-5xl font-light tabular-nums tracking-tight sm:text-6xl ${INK}`}>{formatMinutes(a.totalWorkedMinutes)}</p>
            <div className="mb-6 mt-3 flex flex-wrap items-center gap-2">
              <span className="text-sm text-[#55554f]">Last 14 days</span>
              <Chip tone="good">{a.completed} days completed</Chip>
            </div>
            <AreaChart
              data={p.dailyAttendance}
              getValue={(d) => d.workedMinutes || 0}
              getLabel={(row) => formatDate(row.date, { day: "numeric", month: "short" })}
              getTitle={(row) => formatDate(row.date, { weekday: "short", day: "numeric", month: "short" })}
              formatValue={formatMinutes}
              reference={required ? { value: required, label: `Target ${formatMinutes(required)}` } : undefined}
            />
          </Card>
        </div>
      </div>

      {a.incomplete > (data.today.attendance && !data.today.attendance.checkOut ? 1 : 0) && (
        <div className="flex items-start gap-3 rounded-[24px] bg-[#FAE7DB] px-5 py-4 text-sm text-[#8A4A1F]">
          <AlertTriangle size={17} className="mt-0.5 shrink-0" />
          <p>You have records without a check-out in the last 14 days. Ask HR for an attendance correction so your hours and leave stay accurate.</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Days attended" value={a.totalRecords} footer="Last 14 days" icon={UserCheck} tone="lavender" />
        <Kpi label="On time" value={a.present} chip={`${onTimePct}%`} chipTone={onTimePct >= 80 ? "good" : "warn"} footer="of attended days" icon={CheckCircle2} tone="sage" />
        <Kpi label="Late" value={a.late} chip={a.late ? undefined : "None"} chipTone="good" footer="Checked in after start" icon={Clock3} tone="cream" />
        <Kpi label="Half days" value={a.halfDay} chip={a.halfDay ? undefined : "None"} chipTone="good" footer={`${a.lateArrivalHalfDays} late · ${a.earlyCheckoutHalfDays} early out`} icon={AlertTriangle} tone="peach" />
        <Kpi label="Average day" value={formatMinutes(a.averageWorkedMinutes)} footer="Per attendance record" icon={Timer} tone="sky" />
        <Kpi label="Leave balance" value={`${balance.balance.toFixed(1)} d`} chip={`${Math.round(leaveUsedPct)}% used`} chipTone={leaveUsedPct > 90 ? "bad" : "neutral"} footer={`${balance.used.toFixed(1)} of ${balance.total.toFixed(1)} in ${balance.year}`} icon={Wallet} tone="mint" />
      </div>

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Card tone="white">
            <CardHead
              label="Monthly attendance"
              color="#8FB28A"
              subtitle={`${formatDate(`${data.range.monthly.startMonth}-01`, { month: "short", year: "numeric" })} – ${formatDate(`${data.range.monthly.endMonth}-01`, { month: "short", year: "numeric" })}`}
              right={<Legend items={ATTENDANCE_SERIES} />}
            />
            {hasMonthly ? (
              <BarChart
                data={p.monthlyAttendance}
                series={ATTENDANCE_SERIES}
                getLabel={(row) => row.label.split(" ")[0]}
                getSubLabel={(row) => row.label.split(" ")[1]}
                highlightIndex={p.monthlyAttendance.length - 1}
                getExtra={(row, kind) => (kind === "title" ? row.label : `Avg ${formatMinutes(row.averageWorkedMinutes)}${row.leaveDays ? ` · ${row.leaveDays} leave days` : ""}`)}
              />
            ) : (
              <Empty>Monthly attendance will appear as records build up.</Empty>
            )}
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card tone="lavender">
            <CardHead label="Work mode" color="#A78BD0" subtitle="Last 14 days" />
            <div className="mb-5">
              <Segmented items={opts(["Mode", "Days", "Leave"])} value={mode} onChange={setMode} />
            </div>
            {mode === "Mode" && (
              <RankBars rows={[
                { label: "Office", value: a.office, color: "bg-[#6C86C9]" },
                { label: "Web", value: a.web, color: "bg-[#8FB8D9]" },
                { label: "Saturday WFH", value: a.saturdayWfh, color: "bg-[#A78BD0]" },
              ]} />
            )}
            {mode === "Days" && (
              <RankBars rows={[
                { label: "On time", value: a.present, color: "bg-[#8FB28A]" },
                { label: "Late", value: a.late, color: "bg-[#E7C46B]" },
                { label: "Half day", value: a.halfDay, color: "bg-[#E8A27C]" },
                { label: "No check-out", value: a.incomplete, color: "bg-[#D98B8B]" },
              ]} />
            )}
            {mode === "Leave" && (
              <RankBars rows={[
                { label: "Pending", value: l.pending, color: "bg-[#E7C46B]" },
                { label: "Approved", value: l.approved, color: "bg-[#8FB28A]" },
                { label: "Rejected", value: l.rejected, color: "bg-[#D98B8B]" },
                { label: "Cancelled", value: l.cancelled, color: "bg-[#B9B7AE]" },
              ]} />
            )}
            <p className="mt-6 flex justify-between border-t border-black/[0.07] pt-4 text-sm">
              <span className="text-[#6f6f68]">Leave auto-deducted</span>
              <span className={`font-medium tabular-nums ${a.halfDayLeaveDeducted > 0 ? "text-[#9A3B1E]" : INK}`}>{a.halfDayLeaveDeducted.toFixed(1)} days</span>
            </p>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <HolidaysCard holidays={data.upcomingHolidays} today={today} />
        </div>

        <div className="lg:col-span-7">
          <Card tone="lavender">
            <CardHead label="Recent leave requests" color="#A78BD0" />
            {p.recentLeaveRequests.length === 0 ? (
              <Empty>No leave requests yet.</Empty>
            ) : (
              <div className="space-y-2.5">
                {p.recentLeaveRequests.slice(0, 4).map((leave) => (
                  <ListRow
                    key={leave.id}
                    icon={CalendarDays}
                    tone="lavender"
                    title={leaveRange(leave)}
                    subtitle={`${leave.duration === "half_day" ? "Half day" : `${leave.days} day${leave.days === 1 ? "" : "s"}`}${leave.reason ? ` · ${leave.reason}` : ""}`}
                    trailing={<Pill className={LEAVE_STATUS[leave.status] || LEAVE_STATUS.cancelled}>{leave.status}</Pill>}
                  />
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Card tone="white">
        <CardHead label="Recent attendance" color="#8FB28A" subtitle="Your last 10 records" />
        {p.recentAttendance.length === 0 ? (
          <Empty>No attendance records yet.</Empty>
        ) : (
          <div className="space-y-2">
            <div className={`hidden gap-x-4 px-4 pb-1 text-xs ${MUTED} md:grid ${ATT_GRID}`}>
              <span>Date</span><span>Status</span><span>In</span><span>Out</span><span>Worked</span><span>Mode</span>
            </div>
            {p.recentAttendance.map((record) => {
              const status = statusOf(record);
              const open = !record.checkOut;
              return (
                <div key={record.id} className={`grid grid-cols-2 items-center gap-x-4 gap-y-3 rounded-[20px] bg-[#F5F4F0] px-4 py-3 text-sm md:gap-y-0 ${ATT_GRID}`}>
                  <p className={`font-medium ${INK}`}>{formatDate(record.dateKey, { weekday: "short", day: "2-digit", month: "short" })}</p>
                  <div className="justify-self-end md:justify-self-start"><Pill className={STATUS[status].badge}>{STATUS[status].label}</Pill></div>
                  <Cell label="In"><span className="tabular-nums">{formatTime(record.checkIn)}</span></Cell>
                  <Cell label="Out">
                    {open ? (
                      <span className={record.dateKey === today ? "text-[#4F63A8]" : "font-medium text-[#9A6A16]"}>{record.dateKey === today ? "Working" : "Missing"}</span>
                    ) : (
                      <span className="tabular-nums">{formatTime(record.checkOut)}</span>
                    )}
                  </Cell>
                  <Cell label="Worked"><span className="tabular-nums">{formatMinutes(record.workedMinutes)}</span></Cell>
                  <Cell label="Mode"><span className="capitalize text-[#55554f]">{record.isSaturdayWfh ? "Saturday WFH" : record.attendanceType || "—"}</span></Cell>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

function Cell({ label, children }) {
  return (
    <div className={INK}>
      <span className={`mb-0.5 block text-[11px] md:hidden ${MUTED}`}>{label}</span>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Team / company view                                                 */
/* ------------------------------------------------------------------ */

function OrgView({ analytics, kind }) {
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

  const palette = ["bg-[#6C86C9]", "bg-[#8FB8D9]", "bg-[#A78BD0]", "bg-[#E8A27C]", "bg-[#8FB28A]"];

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className={`grid gap-3 sm:gap-4 ${actions.length > 1 ? "md:grid-cols-3" : "md:grid-cols-1"}`}>
        {actions.map((item) => (
          <ListRow
            key={item.label}
            icon={item.icon}
            tone={item.value > 0 ? "peach" : "mint"}
            title={item.label}
            subtitle={item.value > 0 ? "Waiting for action" : "All caught up"}
            trailing={<span className={`pr-1 text-3xl font-light tabular-nums ${INK}`}>{item.value}</span>}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <Kpi label={isCompany ? "Employees" : "Team size"} value={summary.totalEmployees} chip={`${coverage}%`} chipTone="neutral" footer="with records" icon={Users} tone="lavender" />
        <Kpi label="On time" value={summary.present} chip={pct(summary.present)} chipTone="good" footer="Records, last 14 days" icon={CheckCircle2} tone="sage" />
        <Kpi label="Late" value={summary.late} chip={pct(summary.late)} chipTone="warn" footer="of records" icon={Clock3} tone="cream" />
        <Kpi label="Half days" value={summary.halfDay} chip={pct(summary.halfDay)} chipTone={summary.halfDay ? "bad" : "good"} footer="of records" icon={AlertTriangle} tone="peach" />
        <Kpi label="Not checked out" value={summary.incomplete} footer="Includes people working today" icon={LogOut} tone="white" />
        <Kpi label="Average day" value={formatMinutes(averageMinutes)} footer="Per attendance record" icon={Timer} tone="sky" />
      </div>

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Card tone="sky">
            <CardHead label={`Daily ${scope} attendance`} color="#8C9FD4" right={<RoundIcon icon={Users} />} />
            <p className={`text-5xl font-light tabular-nums tracking-tight sm:text-6xl ${INK}`}>
              {records}
              <span className="ml-2 text-xl text-[#6f6f68]">records</span>
            </p>
            <p className="mb-6 mt-3 text-sm text-[#55554f]">Last 14 days</p>
            <AreaChart
              data={analytics.dailyAttendance}
              getValue={(d) => d.records || 0}
              getLabel={(row) => formatDate(row.date, { day: "numeric", month: "short" })}
              getTitle={(row) => formatDate(row.date, { weekday: "short", day: "numeric", month: "short" })}
              formatValue={(v) => `${v} records`}
              reference={summary.totalEmployees ? { value: summary.totalEmployees, label: `${summary.totalEmployees} employees` } : undefined}
            />
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card tone="lavender">
            <CardHead label="Leave requests" color="#A78BD0" subtitle={`Across the ${scope}`} />
            <div className="mb-5">
              <Segmented items={opts(["Status", "Type"])} value={leaveTab} onChange={setLeaveTab} />
            </div>
            {leaveTab === "Status" ? (
              <RankBars rows={[
                { label: "Pending", value: leave.pending, color: "bg-[#E7C46B]" },
                { label: "Approved", value: leave.approved, color: "bg-[#8FB28A]" },
                { label: "Rejected / cancelled", value: leave.rejected + leave.cancelled, color: "bg-[#B9B7AE]" },
              ]} />
            ) : (
              <RankBars rows={[
                { label: "Full day", value: leave.fullDayRequests, color: "bg-[#6C86C9]" },
                { label: "Half day", value: leave.halfDayRequests, color: "bg-[#8FB8D9]" },
              ]} />
            )}
            <p className="mt-6 flex justify-between border-t border-black/[0.07] pt-4 text-sm">
              <span className="text-[#6f6f68]">Approved days</span>
              <span className={`font-medium tabular-nums ${INK}`}>{leave.totalApprovedDays}</span>
            </p>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Card tone="white">
            <CardHead label={`Monthly ${scope} attendance`} color="#8FB28A" subtitle="Records per month" right={<Legend items={ATTENDANCE_SERIES} />} />
            <BarChart
              data={analytics.monthlyAttendance}
              series={ATTENDANCE_SERIES}
              getLabel={(row) => row.label.split(" ")[0]}
              getSubLabel={(row) => row.label.split(" ")[1]}
              highlightIndex={analytics.monthlyAttendance.length - 1}
              getExtra={(row, k) => (k === "title" ? row.label : `Avg ${formatMinutes(row.averageWorkedMinutes)} per record`)}
            />
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card tone="sage">
            <CardHead label="Departments" color="#7FA06B" subtitle="Employees by department" />
            {analytics.departments.length === 0 ? (
              <Empty>No departments assigned.</Empty>
            ) : (
              <RankBars rows={analytics.departments.slice(0, 8).map((d, i) => ({ label: d.departmentName, value: d.employees, color: palette[i % palette.length] }))} />
            )}
            {isCompany && (
              <div className="mt-6 grid grid-cols-4 gap-2 border-t border-black/[0.07] pt-4 text-center">
                {Object.entries(analytics.roleCounts).map(([role, count]) => (
                  <div key={role}>
                    <p className={`text-xl font-light tabular-nums ${INK}`}>{count}</p>
                    <p className="text-[11px] capitalize text-[#6f7a5c]">{role === "hr" ? "HR" : `${role}s`}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {!isCompany && (
        <Card tone="white">
          <CardHead
            label="Leave requests waiting for you"
            color="#E7C46B"
            subtitle={
              analytics.pendingLeaveApprovals > analytics.pendingLeaveRequests.length
                ? `Showing ${analytics.pendingLeaveRequests.length} of ${analytics.pendingLeaveApprovals}`
                : "Review these so people can plan their time off"
            }
          />
          {analytics.pendingLeaveRequests.length === 0 ? (
            <Empty>Nothing to approve right now.</Empty>
          ) : (
            <div className="grid gap-2.5 lg:grid-cols-2">
              {analytics.pendingLeaveRequests.map((l2) => (
                <ListRow
                  key={l2.id}
                  surface="soft"
                  icon={CalendarClock}
                  tone="cream"
                  title={`${l2.employeeName || "Employee"}${l2.employeeCode ? ` · ${l2.employeeCode}` : ""}`}
                  subtitle={`${leaveRange(l2)} · ${l2.reason || "No reason given"}`}
                  trailing={<Pill className="bg-white text-[#5b5b55]">{l2.duration === "half_day" ? "Half day" : `${l2.days} d`}</Pill>}
                />
              ))}
            </div>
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
    <div className="space-y-4 sm:space-y-5" aria-busy="true">
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-12">
        <div className="h-72 animate-pulse rounded-[28px] bg-[#E3EBD3] lg:col-span-5" />
        <div className="h-72 animate-pulse rounded-[28px] bg-[#DCE6F7] lg:col-span-7" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-[26px] bg-black/[0.05]" />
        ))}
      </div>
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
    <div className="min-h-screen bg-[#F3F2EE]">
      <div className=" space-y-6 p-4 sm:p-6 lg:p-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs sm:text-sm text-[#6f6f68]">
              {data
                ? `${formatDate(data.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}${data.employee.employeeCode ? ` · ${data.employee.employeeCode}` : ""}`
                : "Your attendance, leave and team activity"}
            </p>
            <h1 className={`mt-2 text-[24px] font-light leading-[1.05] tracking-tight sm:text-4xl ${INK}`}>
              {data ? (
                <>
                  {greeting(data.time)}, {" "}
                  {firstName}
                </>
              ) : (
                <>
                  Your day
                  <br />
                  at a glance
                </>
              )}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {data && (
              <span className="hidden text-xs text-[#85857d] sm:inline">
                Updated {new Date(data.generatedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
              </span>
            )}
            <button
              type="button"
              onClick={load}
              disabled={loading}
              aria-label="Refresh dashboard"
              title="Refresh"
              className="flex h-8 sm:h-14 w-8 sm:w-14 items-center justify-center rounded-full bg-[#1C1C1E] text-white outline-none transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-[#1C1C1E]/40 focus-visible:ring-offset-2 disabled:opacity-60"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-3 rounded-[24px] bg-[#F6CFC0] px-5 py-4 text-sm text-[#7A2E16]">
            <AlertTriangle size={17} className="mt-0.5 shrink-0" />
            <span className="flex-1">{error}</span>
            <button type="button" onClick={load} className="font-semibold underline">Try again</button>
          </div>
        )}

        {tabs.length > 1 && <Segmented items={tabs} value={tab} onChange={setTab} />}

        {!data && loading ? (
          <Skeleton />
        ) : data ? (
          <div className={loading ? "opacity-70 transition-opacity" : "transition-opacity"}>
            {tab === "me" && <PersonalView data={data} />}
            {tab === "team" && data.team && <OrgView analytics={data.team} kind="team" />}
            {tab === "company" && data.company && <OrgView analytics={data.company} kind="company" />}
          </div>
        ) : null}
      </div>
    </div>
  );
}