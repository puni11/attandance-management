
import "server-only";


export async function getEmployeeWorkdayStatus(db, employee, dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);

  // Use UTC noon to reliably determine the weekday.
  const date = new Date(Date.UTC(year, month - 1, day, 12));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error("INVALID_DATE");
  }

  const dayOfWeek = date.getUTCDay();

  // Sunday is always a non-working day.
  if (dayOfWeek === 0) {
    return {
      allowed: false,
      reason: "SUNDAY",
      message: "Attendance is not available on Sundays.",
    };
  }

  // Saturday is working only for employees with Saturday enabled.
  const saturdaySchedule = employee.workSchedule?.saturday;

  if (dayOfWeek === 6 && saturdaySchedule?.enabled !== true) {
    return {
      allowed: false,
      reason: "SATURDAY_OFF",
      message: "You are not scheduled to work on Saturdays.",
    };
  }

  // Check active company holidays.
  const holiday = await db.collection("holidays").findOne({
    dateKey,
    status: "active",
  });

  if (holiday) {
    return {
      allowed: false,
      reason: "HOLIDAY",
      message: `Today is a holiday: ${holiday.name}.`,
      holiday: {
        name: holiday.name,
        dateKey: holiday.dateKey,
      },
    };
  }

  // Find approved leave covering this date.
  const approvedLeave = await db.collection("leave_requests").findOne({
    employeeId: employee._id,
    status: "approved",
    startDate: { $lte: dateKey },
    endDate: { $gte: dateKey },
  });

  if (approvedLeave) {
    if (approvedLeave.duration === "full_day") {
      return {
        allowed: false,
        reason: "APPROVED_FULL_DAY_LEAVE",
        message: "You have approved full-day leave for today.",
      };
    }

    // Half-day leave does not block attendance.
    return {
      allowed: true,
      reason: "APPROVED_HALF_DAY_LEAVE",
      message: "You have approved half-day leave today.",
      leave: {
        id: approvedLeave._id.toString(),
        duration: approvedLeave.duration,
        halfDayPeriod: approvedLeave.halfDayPeriod || null,
      },
    };
  }

  return {
    allowed: true,
    reason: "WORKING_DAY",
    message: "Today is a scheduled working day.",
    leave: null,
  };
}
