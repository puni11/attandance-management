
import { ObjectId } from "mongodb";

const ANNUAL_LEAVE_ALLOCATION = 12;

// Generate YYYY-MM-DD dates without timezone conversion.
export function getDateRange(startDate, endDate) {
  const dates = [];

  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);

  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    start > end
  ) {
    return dates;
  }

  const current = new Date(start);

  while (current <= end) {
    dates.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }

  return dates;
}

// Calculate applicable leave days.
export async function calculateLeaveDays(
  db,
  employee,
  startDate,
  endDate,
  duration = "full_day"
) {
  const dates = getDateRange(startDate, endDate);

  if (!dates.length) {
    return 0;
  }

  // Saturday is working only for employees whose schedule enables it.
  const saturdayEnabled =
    employee?.workSchedule?.saturday?.enabled === true;

  // Fetch active holidays within the requested date range.
  const holidays = await db
    .collection("holidays")
    .find({
      dateKey: { $in: dates },
      status: "active",
    })
    .project({ dateKey: 1 })
    .toArray();

  const holidayDates = new Set(
    holidays.map((holiday) => holiday.dateKey)
  );

  // Identify working dates.
  const workingDates = dates.filter((date) => {
    const current = new Date(`${date}T00:00:00.000Z`);
    const day = current.getUTCDay();

    // Sunday is always excluded.
    if (day === 0) return false;

    // Saturday is excluded for employees without Saturday work.
    if (day === 6 && !saturdayEnabled) return false;

    // Active company holidays are excluded.
    if (holidayDates.has(date)) return false;

    return true;
  });

  if (duration === "half_day") {
    // Half-day leave is valid only for one working date.
    return workingDates.length === 1 ? 0.5 : 0;
  }

  return workingDates.length;
}

// Create or retrieve annual leave balance.
export async function getOrCreateLeaveBalance(
  db,
  employee,
  year = new Date().getFullYear()
) {
  if (!employee?._id) {
    throw new Error("Employee information is required.");
  }

  const employeeId = employee._id;

  const collection = db.collection("leave_balances");

  const existing = await collection.findOne({
    employeeId,
    year,
  });

  if (existing) {
    return existing;
  }

  const now = new Date();

  const newBalance = {
    employeeId,
    year,
    total: ANNUAL_LEAVE_ALLOCATION,
    used: 0,
    balance: ANNUAL_LEAVE_ALLOCATION,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await collection.insertOne(newBalance);

    return newBalance;
  } catch (error) {
    // Handle concurrent creation for the same employee/year.
    if (error.code === 11000) {
      const created = await collection.findOne({
        employeeId,
        year,
      });

      if (created) return created;
    }

    throw error;
  }
}

// Serialize balance for API responses.
export function serializeLeaveBalance(balance) {
  if (!balance) return null;

  return {
    _id: balance._id?.toString(),
    employeeId: balance.employeeId?.toString(),
    year: balance.year,
    total: balance.total,
    used: balance.used,
    balance: balance.balance,
    available: balance.balance,
  };
}

// ObjectId validation.
export function isValidObjectId(id) {
  return (
    typeof id === "string" &&
    ObjectId.isValid(id) &&
    new ObjectId(id).toString() === id
  );
}
