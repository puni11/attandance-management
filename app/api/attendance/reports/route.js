
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { requireRole } from "@/lib/permissions";
import { connectDB } from "@/lib/mongodb";
import {
  getIndiaDateTime,
  getAttendancePolicy,
  getEmployeeOfficeTimings,
  timeToMinutes,
} from "@/lib/attendance/helpers";
import { getEmployeeWorkdayStatus } from "@/lib/attendance/workday";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function dateKeys(start, end) {
  const result = [];
  const current = new Date(`${start}T00:00:00.000Z`);
  const last = new Date(`${end}T00:00:00.000Z`);

  while (current <= last) {
    result.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }

  return result;
}

function getHalfDayReason(attendance) {
  if (!attendance) return null;

  if (attendance.isAutomaticHalfDay) {
    return "LATE_ARRIVAL";
  }

  if (attendance.halfDayReason === "LESS_THAN_390_MINUTES") {
    return "EARLY_CHECKOUT";
  }

  if (attendance.leaveStatus === "half_day_leave") {
    return "APPROVED_HALF_DAY_LEAVE";
  }

  return attendance.halfDayReason || null;
}

function getReportStatus({
  attendance,
  workday,
  employee,
  dateKey,
  currentDateTime,
  policy,
}) {
  if (attendance) {
    if (attendance.status) return attendance.status;
    if (attendance.isHalfDay) return "half_day";
    if (attendance.isLate) return "late";

    return "present";
  }

  if (workday.reason === "HOLIDAY") {
    return "holiday";
  }

  // Sunday is the only weekly off.
  // Saturday is a mandatory working day.
  if (workday.reason === "SUNDAY") {
    return "weekly_off";
  }

  if (
    workday.reason === "APPROVED_FULL_DAY_LEAVE" ||
    workday.reason === "APPROVED_LEAVE"
  ) {
    return "on_leave";
  }

  if (workday.reason === "APPROVED_HALF_DAY_LEAVE") {
    return "half_day_leave";
  }

  // Future dates are never marked absent.
  if (dateKey > currentDateTime.dateKey) {
    return "not_marked";
  }

  // Historical scheduled working day with no attendance.
  if (dateKey < currentDateTime.dateKey) {
    return "absent";
  }

  // Today's attendance is absent only after the employee's
  // own scheduled office end time.
  try {
    const timings = getEmployeeOfficeTimings(employee, policy);
    const endMinutes = timeToMinutes(timings.officeEndTime);
    const currentMinutes = timeToMinutes(currentDateTime.time);

    if (
      endMinutes !== null &&
      currentMinutes !== null &&
      currentMinutes >= endMinutes
    ) {
      return "absent";
    }
  } catch (error) {
    console.error(
      "Employee timing error:",
      employee._id,
      error.message
    );
  }

  return "not_marked";
}

function serializeAttendance(record, status) {
  if (!record) return null;

  return {
    id: String(record._id),
    dateKey: record.dateKey,

    checkIn: record.checkIn?.time || null,
    checkOut: record.checkOut?.time || null,

    workedMinutes: Number(record.workedMinutes || 0),
    requiredWorkingMinutes:
      record.requiredWorkingMinutes ?? null,

    mode:
      record.attendanceType ||
      record.mode ||
      "",

    status: record.status || status,

    attendanceDuration:
      record.attendanceDuration || null,

    isLate: Boolean(record.isLate),

    isAutomaticHalfDay: Boolean(
      record.isAutomaticHalfDay
    ),

    isSaturdayWfh: Boolean(
      record.isSaturdayWfh
    ),

    isHalfDay: Boolean(
      record.isHalfDay ||
      record.attendanceDuration === "half_day" ||
      record.status === "half_day"
    ),

    halfDayReason: getHalfDayReason(record),

    isEarlyCheckoutHalfDay:
      record.halfDayReason === "LESS_THAN_390_MINUTES",

    isLateArrivalHalfDay:
      record.isAutomaticHalfDay === true,

    isApprovedHalfDayLeave:
      record.leaveStatus === "half_day_leave",

    halfDayLeaveDeducted: Number(
      record.halfDayLeaveDeducted || 0
    ),

    halfDayLeaveDeductionType:
      record.halfDayLeaveDeductionType || null,

    leaveStatus: record.leaveStatus || "none",
  };
}

function emptyCounts(totalEmployees = 0) {
  return {
    totalEmployees,

    present: 0,
    late: 0,
    halfDay: 0,
    halfDayLeave: 0,
    absent: 0,
    incomplete: 0,

    halfDayDueToLateArrival: 0,
    halfDayDueToEarlyCheckout: 0,
    approvedHalfDayLeave: 0,

    onLeave: 0,
    holiday: 0,
    weeklyOff: 0,
    notMarked: 0,
    nonWorking: 0,

    automaticHalfDayLeaveDeducted: 0,
    workingDays: 0,
  };
}

function addToCounts(counts, row) {
  const statusMap = {
    present: "present",
    late: "late",
    half_day: "halfDay",
    half_day_leave: "halfDayLeave",
    absent: "absent",
    on_leave: "onLeave",
    holiday: "holiday",
    weekly_off: "weeklyOff",
    not_marked: "notMarked",
    non_working: "nonWorking",
  };

  const countKey = statusMap[row.status];

  if (countKey) {
    counts[countKey]++;
  }

  if (row.attendance?.isLateArrivalHalfDay) {
    counts.halfDayDueToLateArrival++;
  }

  if (row.attendance?.isEarlyCheckoutHalfDay) {
    counts.halfDayDueToEarlyCheckout++;
  }

  if (
    row.attendance?.isApprovedHalfDayLeave ||
    row.status === "half_day_leave"
  ) {
    counts.approvedHalfDayLeave++;
  }

  if (row.attendance && !row.attendance.checkOut) {
    counts.incomplete++;
  }

  counts.automaticHalfDayLeaveDeducted +=
    row.attendance?.halfDayLeaveDeducted || 0;

  if (row.isScheduledWorkingDay) {
    counts.workingDays++;
  }
}

async function buildPeriod(
  db,
  employees,
  attendanceMap,
  balanceMap,
  departmentMap,
  keys,
  currentDateTime,
  policy
) {
  const rows = await Promise.all(
    employees.map(async (employee) => {
      const days = [];

      for (const dateKey of keys) {
        const record =
          attendanceMap.get(
            `${employee._id}:${dateKey}`
          ) || null;

        let workday = {
          allowed: true,
          reason: null,
          message: null,
          leave: null,
        };

        if (!record) {
          try {
            workday = await getEmployeeWorkdayStatus(
              db,
              employee,
              dateKey
            );
          } catch (error) {
            console.error(
              "Workday calculation error:",
              employee._id,
              dateKey,
              error.message
            );

            workday = {
              allowed: true,
              reason: "WORKDAY_CHECK_FAILED",
              message: null,
              leave: null,
            };
          }
        }

        const status = getReportStatus({
          attendance: record,
          workday,
          employee,
          dateKey,
          currentDateTime,
          policy,
        });

        const attendance = serializeAttendance(
          record,
          status
        );

        // Monday to Saturday are working days.
        // Sunday and company holidays are non-working days.
        const isScheduledWorkingDay = ![
          "SUNDAY",
          "HOLIDAY",
          "APPROVED_FULL_DAY_LEAVE",
          "APPROVED_LEAVE",
        ].includes(workday.reason);

        days.push({
          date: dateKey,
          status,
          attendance,

          workdayAllowed: workday.allowed,
          workdayReason: workday.reason || null,

          isScheduledWorkingDay,

          leave: workday.leave
            ? {
                type: workday.leave.duration || "",
                status: workday.leave.status || "",
                halfDayPeriod:
                  workday.leave.halfDayPeriod || null,
              }
            : null,
        });
      }

      const employeeCounts = emptyCounts();

      for (const day of days) {
        addToCounts(employeeCounts, day);
      }

      const balance = balanceMap.get(
        String(employee._id)
      );

      return {
        employeeId: String(employee._id),
        employeeCode: employee.employeeCode || "",
        employeeName: employee.name || "",
        email: employee.email || "",
        role: employee.role || "",

        departmentId: employee.departmentId
          ? String(employee.departmentId)
          : null,

        departmentName: employee.departmentId
          ? departmentMap.get(
              String(employee.departmentId)
            ) || ""
          : "",

        counts: employeeCounts,
        days,

        annualLeaveBalance: balance
          ? {
              total: Number(balance.total || 0),
              used: Number(balance.used || 0),
              balance: Number(balance.balance || 0),
            }
          : null,
      };
    })
  );

  const totals = emptyCounts(rows.length);

  for (const row of rows) {
    for (const key of Object.keys(totals)) {
      if (key !== "totalEmployees") {
        totals[key] += row.counts[key] || 0;
      }
    }
  }

  return {
    employees: rows,
    counts: totals,
  };
}

export async function GET(request) {
  try {
    const user = await requireRole([
      "admin",
      "hr",
      "manager",
    ]);

    const db = await connectDB();

    const { searchParams } = new URL(request.url);

    const currentDateTime = getIndiaDateTime();

    const startDate =
      searchParams.get("startDate") ||
      searchParams.get("date") ||
      currentDateTime.dateKey;

    const endDate =
      searchParams.get("endDate") ||
      startDate;

    const departmentId =
      searchParams.get("departmentId") || "";

    const search =
      (searchParams.get("search") || "").trim();

    if (
      !validDate(startDate) ||
      !validDate(endDate) ||
      startDate > endDate
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid date range. Use YYYY-MM-DD.",
        },
        { status: 400 }
      );
    }

    const keys = dateKeys(startDate, endDate);

    if (keys.length > 366) {
      return NextResponse.json(
        {
          success: false,
          message: "Date range cannot exceed 366 days.",
        },
        { status: 400 }
      );
    }

    const employeeFilter = {
      status: "active",
    };

    if (user.role === "manager") {
      employeeFilter.reportingManagerId = user._id;
    }

    if (departmentId) {
      if (!ObjectId.isValid(departmentId)) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid department ID.",
          },
          { status: 400 }
        );
      }

      employeeFilter.departmentId =
        new ObjectId(departmentId);
    }

    if (search) {
      employeeFilter.$or = [
        {
          name: {
            $regex: search,
            $options: "i",
          },
        },
        {
          employeeCode: {
            $regex: search,
            $options: "i",
          },
        },
        {
          email: {
            $regex: search,
            $options: "i",
          },
        },
      ];
    }

    const [employees, policy] = await Promise.all([
      db.collection("users")
        .find(employeeFilter, {
          projection: {
            passwordHash: 0,
            resetPasswordToken: 0,
          },
        })
        .sort({ name: 1 })
        .limit(5000)
        .toArray(),

      getAttendancePolicy(db),
    ]);

    const employeeIds = employees.map(
      (employee) => employee._id
    );

    const years = [
      ...new Set(
        keys.map((key) => Number(key.slice(0, 4)))
      ),
    ];

    const [records, balances, departments] =
      await Promise.all([
        employeeIds.length
          ? db.collection("attendance")
              .find({
                employeeId: {
                  $in: employeeIds,
                },
                dateKey: {
                  $gte: startDate,
                  $lte: endDate,
                },
              })
              .toArray()
          : [],

        employeeIds.length
          ? db.collection("leave_balances")
              .find({
                employeeId: {
                  $in: employeeIds,
                },
                year: {
                  $in: years,
                },
              })
              .toArray()
          : [],

        db.collection("departments")
          .find({
            _id: {
              $in: [
                ...new Map(
                  employees
                    .filter((employee) => employee.departmentId)
                    .map((employee) => [
                      String(employee.departmentId),
                      employee.departmentId,
                    ])
                ).values(),
              ],
            },
          })
          .project({ name: 1 })
          .toArray(),
      ]);

    const attendanceMap = new Map(
      records.map((record) => [
        `${record.employeeId}:${record.dateKey}`,
        record,
      ])
    );

    const departmentMap = new Map(
      departments.map((department) => [
        String(department._id),
        department.name || "",
      ])
    );

    const latestBalanceMap = new Map();

    for (const employee of employees) {
      const employeeBalances = balances
        .filter(
          (balance) =>
            String(balance.employeeId) ===
            String(employee._id)
        )
        .sort((a, b) => b.year - a.year);

      if (employeeBalances[0]) {
        latestBalanceMap.set(
          String(employee._id),
          employeeBalances[0]
        );
      }
    }

    const current = await buildPeriod(
      db,
      employees,
      attendanceMap,
      latestBalanceMap,
      departmentMap,
      keys,
      currentDateTime,
      policy
    );

    let comparison = null;

    const compareStart =
      searchParams.get("compareStartDate");

    const compareEnd =
      searchParams.get("compareEndDate");

    if (compareStart || compareEnd) {
      if (
        !validDate(compareStart) ||
        !validDate(compareEnd) ||
        compareStart > compareEnd
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid comparison date range.",
          },
          { status: 400 }
        );
      }

      const compareKeys = dateKeys(
        compareStart,
        compareEnd
      );

      if (compareKeys.length > 366) {
        return NextResponse.json(
          {
            success: false,
            message: "Comparison range cannot exceed 366 days.",
          },
          { status: 400 }
        );
      }

      const compareRecords =
        employeeIds.length
          ? await db.collection("attendance")
              .find({
                employeeId: {
                  $in: employeeIds,
                },
                dateKey: {
                  $gte: compareStart,
                  $lte: compareEnd,
                },
              })
              .toArray()
          : [];

      const compareMap = new Map(
        compareRecords.map((record) => [
          `${record.employeeId}:${record.dateKey}`,
          record,
        ])
      );

      const result = await buildPeriod(
        db,
        employees,
        compareMap,
        latestBalanceMap,
        departmentMap,
        compareKeys,
        currentDateTime,
        policy
      );

      comparison = {
        startDate: compareStart,
        endDate: compareEnd,
        counts: result.counts,
        employees: result.employees,
      };
    }

    return NextResponse.json({
      success: true,

      startDate,
      endDate,

      date:
        startDate === endDate
          ? startDate
          : null,

      counts: current.counts,
      employees: current.employees,
      comparison,
    });
  } catch (error) {
    console.error(
      "Attendance report error:",
      error
    );

    const status =
      error.message === "UNAUTHORIZED"
        ? 401
        : error.message === "FORBIDDEN"
          ? 403
          : 500;

    return NextResponse.json(
      {
        success: false,
        message:
          status === 500
            ? "Failed to generate attendance report."
            : error.message,
      },
      { status }
    );
  }
}
