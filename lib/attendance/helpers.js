
import "server-only";

import { ObjectId } from "mongodb";
import { DEFAULT_ATTENDANCE_POLICY } from "@/lib/attendance/policy";

/**
 * Convert HH:mm into minutes after midnight.
 */
export function timeToMinutes(value) {
  if (!value || !/^\d{2}:\d{2}$/.test(value)) return null;

  const [hours, minutes] = value.split(":").map(Number);

  if (hours > 23 || minutes > 59) return null;

  return hours * 60 + minutes;
}

/**
 * Current date/time in Asia/Kolkata.
 */
export function getIndiaDateTime(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return {
    dateKey: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}`,
    timestamp: date,
  };
}

/**
 * Calculate GPS distance in metres.
 */
export function getDistanceInMeters(lat1, lon1, lat2, lon2) {
  const earthRadius = 6371000;
  const toRadians = (value) => (value * Math.PI) / 180;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) ** 2;

  return (
    2 *
    earthRadius *
    Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  );
}

/**
 * Read policy from MongoDB and merge it with defaults.
 */
export async function getAttendancePolicy(db) {
  const savedPolicy = await db
    .collection("settings")
    .findOne({ _id: "attendance_policy" });

  return {
    ...DEFAULT_ATTENDANCE_POLICY,
    ...(savedPolicy || {}),
  };
}

/**
 * Resolve employee-specific timings.
 *
 * Employee workSchedule can override global timings.
 */

export function getEmployeeOfficeTimings(employee, policy) {
  const schedule = employee.workSchedule || {};

  const officeStartTime =
    schedule.officeStartTime ||
    schedule.officeStart ||
    policy.defaultOfficeStartTime;

  const officeStartMinutes = timeToMinutes(officeStartTime);

  const gracePeriodMinutes = Number(
    schedule.gracePeriodMinutes ??
      policy.gracePeriodMinutes
  );

  if (
    officeStartMinutes === null ||
    !Number.isFinite(gracePeriodMinutes) ||
    gracePeriodMinutes < 0
  ) {
    throw new Error("INVALID_ATTENDANCE_TIMING");
  }

  const cutoffMinutes =
    officeStartMinutes + gracePeriodMinutes;

  const formatTime = (minutes) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;

    if (hours > 23) {
      throw new Error("INVALID_ATTENDANCE_TIMING");
    }

    return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
  };

  return {
    officeStartTime,

    officeEndTime:
      schedule.officeEndTime ||
      schedule.officeEnd ||
      policy.defaultOfficeEndTime,

    gracePeriodMinutes,

    latestCheckIn: formatTime(cutoffMinutes),

    graceEndMinutes: cutoffMinutes,

    requiredWorkingMinutes: Number(
      schedule.requiredWorkingMinutes ??
        policy.requiredWorkingMinutes
    ),

    lateArrivalRequiredMinutes: Number(
      schedule.lateArrivalRequiredMinutes ??
        policy.lateArrivalRequiredMinutes
    ),
  };
}


/**
 * Validate GPS coordinates.
 */
export function validateCoordinates(latitude, longitude) {
  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/**
 * Find today's attendance record.
 */
export async function getTodayAttendance(db, employeeId, dateKey) {
  if (!ObjectId.isValid(employeeId)) return null;

  return db.collection("attendance").findOne({
    employeeId: new ObjectId(employeeId),
    dateKey,
  });
}
