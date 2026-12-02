
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { connectDB } from "@/lib/mongodb";
import { requireRole } from "@/lib/permissions";
import { getIndiaDateTime } from "@/lib/attendance/helpers";
import { getEmployeeWorkdayStatus } from "@/lib/attendance/workday";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_ROLES = ["employee", "manager", "hr", "admin"];

const MONTHS_TO_SHOW = 6;
const DAYS_TO_SHOW = 14;

function getDateKey(date) {
  return date.toISOString().slice(0, 10);
}

function getDateRange(todayKey) {
  const today = new Date(`${todayKey}T12:00:00.000Z`);

  const daily = [];

  for (let i = DAYS_TO_SHOW - 1; i >= 0; i--) {
    const date = new Date(today);
    date.setUTCDate(date.getUTCDate() - i);
    daily.push(getDateKey(date));
  }

  const firstMonth = new Date(
    Date.UTC(
      today.getUTCFullYear(),
      today.getUTCMonth() - (MONTHS_TO_SHOW - 1),
      1
    )
  );

  const monthly = [];

  for (let i = 0; i < MONTHS_TO_SHOW; i++) {
    const date = new Date(firstMonth);
    date.setUTCMonth(date.getUTCMonth() + i);

    monthly.push(date.toISOString().slice(0, 7));
  }

  return {
    daily,
    monthly,
    startDate: daily[0],
    endDate: todayKey,
    startMonth: monthly[0],
  };
}

function createAttendanceBucket(date) {
  return {
    date,
    total: 0,
    present: 0,
    late: 0,
    halfDay: 0,
    absent: 0,
    onLeave: 0,
    notMarked: 0,
    workedMinutes: 0,
    records: 0,
  };
}

function createMonthlyBucket(month) {
  return {
    month,
    total: 0,
    present: 0,
    late: 0,
    halfDay: 0,
    absent: 0,
    onLeave: 0,
    workedMinutes: 0,
    records: 0,
    leaveRequests: 0,
    leaveDays: 0,
  };
}

function getStatus(record) {
  if (!record) return "not_marked";

  if (record.status === "half_day" || record.isHalfDay) {
    return "half_day";
  }

  if (record.status === "late" || record.isLate) {
    return "late";
  }

  return "present";
}

function serializeAttendance(record) {
  if (!record) return null;

  return {
    id: String(record._id),
    dateKey: record.dateKey,
    checkIn: record.checkIn?.time || null,
    checkOut: record.checkOut?.time || null,
    workedMinutes: Number(record.workedMinutes || 0),
    requiredWorkingMinutes:
      record.requiredWorkingMinutes ?? null,
    status: getStatus(record),
    isLate: Boolean(record.isLate),
    isHalfDay: Boolean(
      record.isHalfDay ||
      record.attendanceDuration === "half_day" ||
      record.status === "half_day"
    ),
    isAutomaticHalfDay: Boolean(record.isAutomaticHalfDay),
    halfDayReason: record.halfDayReason || null,
    attendanceType:
      record.attendanceType || record.mode || "",
    isSaturdayWfh: Boolean(record.isSaturdayWfh),
  };
}

function addAttendanceToBucket(bucket, record) {
  const status = getStatus(record);

  bucket.total += 1;
  bucket.records += 1;
  bucket.workedMinutes += Number(record.workedMinutes || 0);

  if (status === "present") bucket.present += 1;
  if (status === "late") bucket.late += 1;
  if (status === "half_day") bucket.halfDay += 1;
}

function addLeaveToBucket(bucket, leave) {
  bucket.leaveRequests += 1;
  bucket.leaveDays += Number(leave.days || 0);
}

function getMonthLabel(month) {
  const [year, monthNumber] = month.split("-").map(Number);

  return new Date(Date.UTC(year, monthNumber - 1, 1))
    .toLocaleDateString("en-IN", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
}

function serializeLeave(leave) {
  return {
    id: String(leave._id),
    startDate: leave.startDate || null,
    endDate: leave.endDate || null,
    duration: leave.duration || "full_day",
    days: Number(leave.days || 0),
    reason: leave.reason || "",
    status: leave.status || "pending",
    createdAt: leave.createdAt || null,
  };
}

function makeAttendanceSummary(records) {
  const summary = {
    totalRecords: records.length,
    present: 0,
    late: 0,
    halfDay: 0,
    completed: 0,
    incomplete: 0,
    totalWorkedMinutes: 0,
    averageWorkedMinutes: 0,
    office: 0,
    web: 0,
    saturdayWfh: 0,
    lateArrivalHalfDays: 0,
    earlyCheckoutHalfDays: 0,
    halfDayLeaveDeducted: 0,
  };

  for (const record of records) {
    const status = getStatus(record);

    if (status === "present") summary.present++;
    if (status === "late") summary.late++;
    if (status === "half_day") summary.halfDay++;

    if (record.checkIn?.time && record.checkOut?.time) {
      summary.completed++;
    } else if (record.checkIn?.time) {
      summary.incomplete++;
    }

    summary.totalWorkedMinutes += Number(
      record.workedMinutes || 0
    );

    const mode = record.attendanceType || record.mode;

    if (mode === "office") summary.office++;
    if (mode === "web") summary.web++;

    if (record.isSaturdayWfh) summary.saturdayWfh++;

    if (record.isAutomaticHalfDay) {
      summary.lateArrivalHalfDays++;
    }

    if (
      record.halfDayReason === "LESS_THAN_390_MINUTES"
    ) {
      summary.earlyCheckoutHalfDays++;
    }

    summary.halfDayLeaveDeducted += Number(
      record.halfDayLeaveDeducted || 0
    );
  }

  summary.averageWorkedMinutes =
    summary.totalRecords > 0
      ? Math.round(
          summary.totalWorkedMinutes / summary.totalRecords
        )
      : 0;

  return summary;
}

function makeLeaveSummary(requests) {
  const summary = {
    totalRequests: requests.length,
    pending: 0,
    approved: 0,
    rejected: 0,
    cancelled: 0,
    totalApprovedDays: 0,
    fullDayRequests: 0,
    halfDayRequests: 0,
  };

  for (const leave of requests) {
    if (leave.status === "pending") summary.pending++;
    if (leave.status === "approved") {
      summary.approved++;
      summary.totalApprovedDays += Number(leave.days || 0);
    }
    if (leave.status === "rejected") summary.rejected++;
    if (leave.status === "cancelled") summary.cancelled++;

    if (leave.duration === "half_day") {
      summary.halfDayRequests++;
    } else {
      summary.fullDayRequests++;
    }
  }

  return summary;
}

export async function GET() {
  try {
    const user = await requireRole(ALLOWED_ROLES);
    const db = await connectDB();

    const employeeId = new ObjectId(user._id);
    const now = getIndiaDateTime();
    const year = Number(now.dateKey.slice(0, 4));

    const employee = await db.collection("users").findOne(
      {
        _id: employeeId,
        status: "active",
      },
      {
        projection: {
          passwordHash: 0,
          resetPasswordToken: 0,
        },
      }
    );

    if (!employee) {
      return NextResponse.json(
        {
          success: false,
          message: "Active employee profile not found.",
        },
        { status: 404 }
      );
    }

    const range = getDateRange(now.dateKey);

    const isManager = user.role === "manager";
    const isHrOrAdmin = ["hr", "admin"].includes(user.role);

    // ----------------------------------------
    // DATA SCOPE
    // ----------------------------------------

    let scopedEmployees = [employee];

    if (isManager || isHrOrAdmin) {
      const employeeFilter = {
        status: "active",
      };

      if (isManager) {
        employeeFilter.reportingManagerId = employeeId;
      }

      scopedEmployees = await db.collection("users")
        .find(employeeFilter, {
          projection: {
            passwordHash: 0,
            resetPasswordToken: 0,
          },
        })
        .sort({ name: 1 })
        .limit(5000)
        .toArray();
    }

    const scopedEmployeeIds = scopedEmployees.map(
      (item) => item._id
    );

    const scopedIdStrings = new Set(
      scopedEmployeeIds.map(String)
    );

    // ----------------------------------------
    // FETCH DATA
    // ----------------------------------------

    const [
      todayAttendance,
      recentAttendance,
      attendanceRecords,
      leaveRequests,
      leaveBalance,
      upcomingHolidays,
      workday,
    ] = await Promise.all([
      db.collection("attendance").findOne({
        employeeId,
        dateKey: now.dateKey,
      }),

      db.collection("attendance")
        .find({ employeeId })
        .sort({ dateKey: -1 })
        .limit(10)
        .toArray(),

      db.collection("attendance")
        .find({
          employeeId: { $in: scopedEmployeeIds },
          dateKey: {
            $gte: range.startDate,
            $lte: range.endDate,
          },
        })
        .sort({ dateKey: 1 })
        .toArray(),

      db.collection("leave_requests")
        .find({
          employeeId: { $in: scopedEmployeeIds },
          $or: [
            { startDate: { $gte: range.startDate } },
            {
              startDate: { $lt: range.startDate },
              endDate: { $gte: range.startDate },
            },
          ],
        })
        .sort({ createdAt: -1 })
        .toArray(),

      db.collection("leave_balances").findOne({
        employeeId,
        year,
      }),

      db.collection("holidays")
        .find({
          status: "active",
          dateKey: { $gte: now.dateKey },
        })
        .sort({ dateKey: 1 })
        .limit(5)
        .toArray(),

      getEmployeeWorkdayStatus(
        db,
        employee,
        now.dateKey
      ),
    ]);

    // ----------------------------------------
    // PERSONAL ANALYTICS
    // ----------------------------------------

    const personalAttendance = attendanceRecords.filter(
      (record) => String(record.employeeId) === String(employeeId)
    );

    const personalLeaves = leaveRequests.filter(
      (leave) => String(leave.employeeId) === String(employeeId)
    );

    const attendanceSummary = makeAttendanceSummary(
      personalAttendance
    );

    const leaveSummary = makeLeaveSummary(personalLeaves);

    // ----------------------------------------
    // DAILY CHART DATA
    // ----------------------------------------

    const dailyMap = new Map(
      range.daily.map((date) => [
        date,
        createAttendanceBucket(date),
      ])
    );

    for (const record of personalAttendance) {
      const bucket = dailyMap.get(record.dateKey);
      if (bucket) addAttendanceToBucket(bucket, record);
    }

    // ----------------------------------------
    // MONTHLY CHART DATA
    // ----------------------------------------

    const monthlyMap = new Map(
      range.monthly.map((month) => [
        month,
        createMonthlyBucket(month),
      ])
    );

    for (const record of personalAttendance) {
      const month = record.dateKey?.slice(0, 7);
      const bucket = monthlyMap.get(month);

      if (bucket) addAttendanceToBucket(bucket, record);
    }

    for (const leave of personalLeaves) {
      if (leave.status !== "approved") continue;

      const month = String(
        leave.startDate || ""
      ).slice(0, 7);

      const bucket = monthlyMap.get(month);

      if (bucket) addLeaveToBucket(bucket, leave);
    }

    const monthlyAttendance = [...monthlyMap.values()].map(
      (item) => ({
        ...item,
        label: getMonthLabel(item.month),
        averageWorkedMinutes:
          item.records > 0
            ? Math.round(item.workedMinutes / item.records)
            : 0,
      })
    );

    const dailyAttendance = [...dailyMap.values()];

    // ----------------------------------------
    // PERSONAL LEAVE TREND
    // ----------------------------------------

    const leaveTrend = monthlyAttendance.map((item) => ({
      month: item.month,
      label: item.label,
      requests: item.leaveRequests,
      approvedDays: item.leaveDays,
    }));

    // ----------------------------------------
    // TEAM / COMPANY ANALYTICS
    // ----------------------------------------

    let teamAnalytics = null;
    let companyAnalytics = null;

    if (isManager || isHrOrAdmin) {
      const attendanceByEmployee = new Map();

      for (const record of attendanceRecords) {
        const id = String(record.employeeId);

        if (!attendanceByEmployee.has(id)) {
          attendanceByEmployee.set(id, []);
        }

        attendanceByEmployee.get(id).push(record);
      }

      const teamSummary = {
        totalEmployees: scopedEmployees.length,
        employeesWithAttendance: 0,
        present: 0,
        late: 0,
        halfDay: 0,
        incomplete: 0,
        totalWorkedMinutes: 0,
      };

      const teamMonthlyMap = new Map(
        range.monthly.map((month) => [
          month,
          createMonthlyBucket(month),
        ])
      );

      const teamDailyMap = new Map(
        range.daily.map((date) => [
          date,
          createAttendanceBucket(date),
        ])
      );

      const departmentMap = new Map();

      for (const person of scopedEmployees) {
        const personRecords =
          attendanceByEmployee.get(String(person._id)) || [];

        if (personRecords.length > 0) {
          teamSummary.employeesWithAttendance++;
        }

        const departmentKey = person.departmentId
          ? String(person.departmentId)
          : "unassigned";

        if (!departmentMap.has(departmentKey)) {
          departmentMap.set(departmentKey, {
            departmentId:
              departmentKey === "unassigned"
                ? null
                : departmentKey,
            departmentName: "Unassigned",
            employees: 0,
          });
        }

        departmentMap.get(departmentKey).employees++;
      }

      for (const record of attendanceRecords) {
        const status = getStatus(record);
        const month = record.dateKey?.slice(0, 7);

        if (status === "present") teamSummary.present++;
        if (status === "late") teamSummary.late++;
        if (status === "half_day") teamSummary.halfDay++;

        if (record.checkIn?.time && !record.checkOut?.time) {
          teamSummary.incomplete++;
        }

        teamSummary.totalWorkedMinutes += Number(
          record.workedMinutes || 0
        );

        const monthlyBucket = teamMonthlyMap.get(month);
        if (monthlyBucket) {
          addAttendanceToBucket(monthlyBucket, record);
        }

        const dailyBucket = teamDailyMap.get(record.dateKey);
        if (dailyBucket) {
          addAttendanceToBucket(dailyBucket, record);
        }
      }

      const departmentIds = [
        ...new Set(
          scopedEmployees
            .filter((person) => person.departmentId)
            .map((person) => String(person.departmentId))
        ),
      ];

      const departments = departmentIds.length
        ? await db.collection("departments")
            .find({
              _id: {
                $in: departmentIds.map((id) => new ObjectId(id)),
              },
            })
            .project({ name: 1 })
            .toArray()
        : [];

      const departmentNames = new Map(
        departments.map((department) => [
          String(department._id),
          department.name || "Department",
        ])
      );

      for (const [key, item] of departmentMap) {
        if (key !== "unassigned") {
          item.departmentName =
            departmentNames.get(key) || "Department";
        }
      }

      const teamMonthlyAttendance = [
        ...teamMonthlyMap.values(),
      ].map((item) => ({
        ...item,
        label: getMonthLabel(item.month),
        averageWorkedMinutes:
          item.records > 0
            ? Math.round(item.workedMinutes / item.records)
            : 0,
      }));

      const teamDailyAttendance = [
        ...teamDailyMap.values(),
      ];

      const teamLeaveRequests = leaveRequests.filter(
        (leave) =>
          scopedIdStrings.has(String(leave.employeeId))
      );

      const pendingLeaves = teamLeaveRequests.filter(
        (leave) => leave.status === "pending"
      );

      const teamLeaveSummary = makeLeaveSummary(
        teamLeaveRequests
      );

      teamAnalytics = {
        summary: teamSummary,
        monthlyAttendance: teamMonthlyAttendance,
        dailyAttendance: teamDailyAttendance,
        departments: [...departmentMap.values()].sort(
          (a, b) => b.employees - a.employees
        ),
        leaveSummary: teamLeaveSummary,
        pendingLeaveApprovals: pendingLeaves.length,
        pendingLeaveRequests: pendingLeaves.slice(0, 8).map(
          (leave) => {
            const person = scopedEmployees.find(
              (item) =>
                String(item._id) === String(leave.employeeId)
            );

            return {
              ...serializeLeave(leave),
              employeeName: person?.name || "",
              employeeCode: person?.employeeCode || "",
            };
          }
        ),
      };

      if (isHrOrAdmin) {
        const [
          pendingCorrections,
          pendingLateApprovals,
          activeDepartments,
        ] = await Promise.all([
          db.collection("attendance_correction_requests")
            .countDocuments({ status: "pending" }),

          db.collection("attendance_late_approvals")
            .countDocuments({ status: "pending" }),

          db.collection("departments")
            .countDocuments({ status: "active" }),
        ]);

        const roleCounts = {
          employee: 0,
          manager: 0,
          hr: 0,
          admin: 0,
        };

        for (const person of scopedEmployees) {
          if (Object.hasOwn(roleCounts, person.role)) {
            roleCounts[person.role]++;
          }
        }

        companyAnalytics = {
          totalEmployees: scopedEmployees.length,
          activeDepartments,
          roleCounts,
          pendingLeaveApprovals: leaveRequests.filter(
            (leave) => leave.status === "pending"
          ).length,
          pendingAttendanceCorrections: pendingCorrections,
          pendingLateApprovals,
          teamAttendance: teamSummary,
          monthlyAttendance: teamMonthlyAttendance,
          dailyAttendance: teamDailyAttendance,
          departments: [...departmentMap.values()].sort(
            (a, b) => b.employees - a.employees
          ),
          leaveSummary: teamLeaveSummary,
        };
      }
    }

    // ----------------------------------------
    // RESPONSE
    // ----------------------------------------

    return NextResponse.json({
      success: true,

      generatedAt: new Date().toISOString(),

      date: now.dateKey,
      time: now.time,

      range: {
        daily: {
          startDate: range.startDate,
          endDate: range.endDate,
          days: DAYS_TO_SHOW,
        },
        monthly: {
          startMonth: range.startMonth,
          endMonth: now.dateKey.slice(0, 7),
          months: MONTHS_TO_SHOW,
        },
      },

      employee: {
        id: String(employee._id),
        name: employee.name || "",
        employeeCode: employee.employeeCode || "",
        email: employee.email || "",
        role: employee.role || "",
        departmentId: employee.departmentId
          ? String(employee.departmentId)
          : null,
        workSchedule: employee.workSchedule || null,
      },

      today: {
        attendance: serializeAttendance(todayAttendance),
        workday: {
          allowed: workday.allowed,
          reason: workday.reason || null,
          message: workday.message || null,
          leave: workday.leave || null,
        },
      },

      personal: {
        attendanceSummary,
        leaveSummary,

        leaveBalance: leaveBalance
          ? {
              year: leaveBalance.year,
              total: Number(leaveBalance.total || 0),
              used: Number(leaveBalance.used || 0),
              balance: Number(leaveBalance.balance || 0),
            }
          : {
              year,
              total: 12,
              used: 0,
              balance: 12,
            },

        dailyAttendance,
        monthlyAttendance,
        leaveTrend,

        recentAttendance: recentAttendance.map(
          serializeAttendance
        ),

        recentLeaveRequests: personalLeaves
          .slice(0, 8)
          .map(serializeLeave),
      },

      upcomingHolidays: upcomingHolidays.map((holiday) => ({
        id: String(holiday._id),
        name: holiday.name || "Holiday",
        dateKey: holiday.dateKey,
        description: holiday.description || "",
      })),

      team: isManager ? teamAnalytics : null,

      company: isHrOrAdmin ? companyAnalytics : null,
    });
  } catch (error) {
    console.error("Dashboard analytics error:", error);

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
            ? "Unable to load dashboard analytics."
            : error.message,
      },
      { status }
    );
  }
}
