
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { connectDB } from "@/lib/mongodb";
import { requireRole } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";

import { getEmployeeWorkdayStatus } from "@/lib/attendance/workday";
import {
  getIndiaDateTime,
  timeToMinutes,
  getAttendancePolicy,
  getEmployeeOfficeTimings,
} from "@/lib/attendance/helpers";

function response(message, status = 400) {
  return NextResponse.json(
    { success: false, message },
    { status }
  );
}

function validDateKey(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

// GET: Employee sees own requests.
// Manager sees direct reports.
// Admin and HR see all requests.

export async function GET() {
  try {
    const user = await requireRole([
      ROLES.EMPLOYEE,
      ROLES.MANAGER,
      ROLES.ADMIN,
      ROLES.HR,
    ]);

    const db = await connectDB();

    const filter = {};

    if (user.role === ROLES.EMPLOYEE) {
      filter.employeeId = new ObjectId(user._id);
    } else if (user.role === ROLES.MANAGER) {
      filter.reportingManagerId = new ObjectId(user._id);
    }

    const approvals = await db
      .collection("attendance_late_approvals")
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(200)
      .toArray();

    const employeeIds = [
      ...new Map(
        approvals.map((item) => [
          item.employeeId.toString(),
          item.employeeId,
        ])
      ).values(),
    ];

    const employees = employeeIds.length
      ? await db.collection("users").find(
          { _id: { $in: employeeIds } },
          { projection: { passwordHash: 0 } }
        ).toArray()
      : [];

    const employeeMap = new Map(
      employees.map((employee) => [
        employee._id.toString(),
        employee,
      ])
    );

    const results = approvals.map((item) => {
      const employee = employeeMap.get(
        item.employeeId.toString()
      );

      return {
        ...item,
        _id: item._id.toString(),
        employeeId: item.employeeId.toString(),
        reportingManagerId:
          item.reportingManagerId?.toString() || null,
        reviewedBy: item.reviewedBy?.toString() || null,
        attendanceId: item.attendanceId?.toString() || null,

        employee: employee
          ? {
              id: employee._id.toString(),
              name: employee.name || employee.fullName || "",
              employeeCode: employee.employeeCode || "",
              email: employee.email || "",
            }
          : null,
      };
    });

    return NextResponse.json({
      success: true,
      approvals: results,
    });
  } catch (error) {
    console.error("Late approvals GET error:", error);

    if (error.message === "UNAUTHORIZED") {
      return response("Please log in.", 401);
    }

    if (error.message === "FORBIDDEN") {
      return response("You do not have permission.", 403);
    }

    return response("Unable to fetch late-arrival requests.", 500);
  }
}


// POST: Submit prior late-arrival approval request.

export async function POST(request) {
  try {
    const user = await requireRole([
      ROLES.EMPLOYEE,
      ROLES.MANAGER,
      ROLES.HR,
      ROLES.ADMIN,
    ]);

    let body;

    try {
      body = await request.json();
    } catch {
      return response("Invalid request body.");
    }

    const { dateKey, reason } = body || {};

    if (!validDateKey(dateKey)) {
      return response("Please provide a valid date.");
    }

    if (
      typeof reason !== "string" ||
      reason.trim().length < 5 ||
      reason.trim().length > 500
    ) {
      return response(
        "Reason must be between 5 and 500 characters."
      );
    }

    const db = await connectDB();
    const employeeId = new ObjectId(user._id);

    const employee = await db.collection("users").findOne({
      _id: employeeId,
      status: "active",
    });

    if (!employee) {
      return response("Active employee not found.", 404);
    }

    if (!employee.reportingManagerId) {
      return response(
        "No reporting manager is assigned to your account. Contact HR."
      );
    }

    if (!ObjectId.isValid(employee.reportingManagerId.toString())) {
      return response(
        "Invalid reporting manager configuration. Contact HR."
      );
    }

    // Current date and time in India.
    const indiaNow = getIndiaDateTime();
    const today = indiaNow.dateKey;

    if (dateKey < today) {
      return response(
        "You cannot request late-arrival approval for a past date."
      );
    }

    // Validate working day, Saturday schedule and holidays.
    const workday = await getEmployeeWorkdayStatus(
      db,
      employee,
      dateKey
    );

    if (!workday.allowed) {
      return response(workday.message, 400);
    }

    // Check whether attendance is already recorded.
    const existingAttendance = await db
      .collection("attendance")
      .findOne({
        employeeId,
        dateKey,
      });

    if (existingAttendance) {
      return response(
        "Attendance is already recorded for this date.",
        409
      );
    }

    // Same-day requests must be submitted before or at
    // the employee's individual cutoff time.
    if (dateKey === today) {
      const policy = await getAttendancePolicy(db);

      const timings = getEmployeeOfficeTimings(
        employee,
        policy
      );

      const officeStartMinutes = timeToMinutes(
        timings.officeStartTime
      );

      const currentMinutes = timeToMinutes(
        indiaNow.time
      );

      if (
        officeStartMinutes === null ||
        currentMinutes === null
      ) {
        return response(
          "Unable to calculate your attendance cutoff. Contact HR.",
          500
        );
      }

      const cutoffMinutes =
        officeStartMinutes + timings.gracePeriodMinutes;

      if (currentMinutes > cutoffMinutes) {
        return response(
          `The request deadline has passed. Your late-arrival request must be submitted by ${timings.latestCheckIn}.`,
          400
        );
      }
    }

    // Prevent duplicate pending or approved requests.
    const existingRequest = await db
      .collection("attendance_late_approvals")
      .findOne({
        employeeId,
        dateKey,
        status: { $in: ["pending", "approved"] },
      });

    if (existingRequest) {
      return response(
        `A ${existingRequest.status} request already exists for this date.`,
        409
      );
    }

    const now = new Date();

    const approval = {
      employeeId,

      employeeName:
        employee.name || employee.fullName || "",

      employeeCode: employee.employeeCode || "",

      reportingManagerId: new ObjectId(
        employee.reportingManagerId
      ),

      dateKey,
      reason: reason.trim(),

      status: "pending",

      reviewedBy: null,
      reviewedAt: null,
      reviewerRole: null,
      remarks: null,

      usedAt: null,
      attendanceId: null,

      createdAt: now,
      updatedAt: now,
    };

    const result = await db
      .collection("attendance_late_approvals")
      .insertOne(approval);

    return NextResponse.json(
      {
        success: true,
        message: "Late-arrival approval request submitted.",
        approval: {
          id: result.insertedId.toString(),
          dateKey,
          status: "pending",
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Late approvals POST error:", error);

    // Duplicate-key protection if the unique index is installed.
    if (error.code === 11000) {
      return response(
        "A late-arrival request already exists for this date.",
        409
      );
    }

    if (error.message === "UNAUTHORIZED") {
      return response("Please log in.", 401);
    }

    if (error.message === "FORBIDDEN") {
      return response("You do not have permission.", 403);
    }

    return response("Unable to submit late-arrival request.", 500);
  }
}
