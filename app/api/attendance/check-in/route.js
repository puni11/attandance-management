
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { connectDB } from "@/lib/mongodb";
import { requireRole } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";

import {
  getAttendancePolicy,
  getDistanceInMeters,
  getEmployeeOfficeTimings,
  getIndiaDateTime,
  validateCoordinates,
  timeToMinutes,
} from "@/lib/attendance/helpers";

import { getEmployeeWorkdayStatus } from "@/lib/attendance/workday";
import { sendPushNotification } from "@/lib/push";

function fail(message, status = 400) {
  return NextResponse.json({ success: false, message }, { status });
}

const allowedRoles = [
  ROLES.EMPLOYEE,
  ROLES.MANAGER,
  ROLES.HR,
  ROLES.ADMIN,
];
async function notifyManagerOnCheckIn(db, employee, attendance) {
  try {
    if (!employee.reportingManagerId) {
      console.log("No reporting manager assigned:", employee._id);
      return;
    }

    const managerId = String(employee.reportingManagerId);

    const subscriptions = await db
      .collection("push_subscriptions")
      .find({
        userId: managerId,
        active: true,
      })
      .toArray();

    if (!subscriptions.length) {
      console.log("No active manager push subscriptions:", managerId);
      return;
    }

    const payload = {
      title: "Employee Check-in",

      body: `${employee.name || employee.fullName || "An employee"} (${employee.employeeCode || ""}) checked in at ${attendance.checkIn.time} via ${
        attendance.attendanceType === "office" ? "Office" : "WFH/Web"
      }. Status: ${attendance.status}.`,

      url: "/dashboard/attendance",
      tag: `attendance-checkin-${attendance._id || attendance.dateKey}-${employee._id}`,
    };

    const results = await Promise.allSettled(
      subscriptions.map(async (item) => {
        try {
          await sendPushNotification(item.subscription, payload);
        } catch (error) {
          if ([404, 410].includes(error.statusCode)) {
            await db.collection("push_subscriptions").updateOne(
              { _id: item._id },
              {
                $set: {
                  active: false,
                  updatedAt: new Date(),
                },
              }
            );
          }

          throw error;
        }
      })
    );

    const sent = results.filter(
      (result) => result.status === "fulfilled"
    ).length;

    console.log(
      `Manager check-in notification: ${sent}/${subscriptions.length} sent`
    );

    results.forEach((result) => {
      if (result.status === "rejected") {
        console.error("Manager push failed:", result.reason);
      }
    });
  } catch (error) {
    console.error("Manager check-in notification error:", error);
  }
}
export async function GET() {
  try {
    const user = await requireRole(allowedRoles);
    const db = await connectDB();
    const employeeId = new ObjectId(user._id);
    const { dateKey } = getIndiaDateTime();

    const attendance = await db.collection("attendance").findOne({
      employeeId,
      dateKey,
    });

    return NextResponse.json({
      success: true,
      attendance: attendance
        ? {
            ...attendance,
            _id: attendance._id.toString(),
            employeeId: attendance.employeeId.toString(),
          }
        : null,
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") return fail("Please log in.", 401);
    if (error.message === "FORBIDDEN") return fail("Access denied.", 403);

    console.error("Attendance GET:", error);
    return fail("Unable to load attendance.", 500);
  }
}

export async function POST(request) {
  let claimedApprovalId = null;
  let claimedAt = null;
  let db = null;

  try {
    const user = await requireRole(allowedRoles);

    const body = await request.json().catch(() => null);
    if (!body) return fail("Invalid request body.");

    const { mode, latitude, longitude } = body;

    if (!["office", "web"].includes(mode)) {
      return fail("Invalid attendance mode.");
    }

    if (!validateCoordinates(latitude, longitude)) {
      return fail("Please allow location access and try again.");
    }

    db = await connectDB();

    const employeeId = new ObjectId(user._id);

    const employee = await db.collection("users").findOne({
      _id: employeeId,
      status: "active",
    });

    if (!employee) return fail("Active employee not found.", 404);

    const policy = await getAttendancePolicy(db);
    const indiaNow = getIndiaDateTime();

    const workday = await getEmployeeWorkdayStatus(
      db,
      employee,
      indiaNow.dateKey
    );

    if (!workday.allowed) {
      return fail(workday.message, 403);
    }

    const [year, month, day] = indiaNow.dateKey.split("-").map(Number);

    const weekday = new Date(
      Date.UTC(year, month - 1, day, 12)
    ).getUTCDay();

    // Saturday is mandatory working day for every employee.
    // Employees can choose either Office or WFH attendance.
    const isSaturday = weekday === 6;
    const isSaturdayWfh = isSaturday && mode === "web";

    let distanceFromOffice = null;

    // Office attendance must be within 100 metres.
    if (mode === "office") {
      const officeLatitude = Number(policy.officeLatitude);
      const officeLongitude = Number(policy.officeLongitude);

      if (
        !Number.isFinite(officeLatitude) ||
        !Number.isFinite(officeLongitude)
      ) {
        return fail("Office location is not configured correctly.", 500);
      }

      distanceFromOffice = getDistanceInMeters(
        latitude,
        longitude,
        officeLatitude,
        officeLongitude
      );

      if (distanceFromOffice > 100) {
        return fail(
          `You are ${Math.round(distanceFromOffice)} metres away. Check-in is allowed only within 100 metres of the office.`,
          403
        );
      }
    }

    // Web attendance records GPS without a home-location restriction.
    const attendanceCollection = db.collection("attendance");

    const existing = await attendanceCollection.findOne({
      employeeId,
      dateKey: indiaNow.dateKey,
    });

    if (existing) {
      return fail("You have already checked in today.", 409);
    }

    let isLate = false;
    let isAutomaticHalfDay = false;
    let priorApproval = null;
    let requiredWorkingMinutes = 480;

    if (isSaturdayWfh) {
      // Saturday WFH requires six working hours.
      // No office start-time or late-arrival cutoff.
      requiredWorkingMinutes = 360;
    } else {
      const timings = getEmployeeOfficeTimings(employee, policy);

      const currentMinutes = timeToMinutes(indiaNow.time);
      const startMinutes = timeToMinutes(timings.officeStartTime);
      const cutoffMinutes =
        startMinutes + timings.gracePeriodMinutes;

      if (
        currentMinutes === null ||
        startMinutes === null ||
        !Number.isFinite(cutoffMinutes)
      ) {
        return fail(
          "Employee attendance timing is not configured correctly.",
          500
        );
      }

      isLate = currentMinutes > cutoffMinutes;

      if (isLate) {
        priorApproval = await db
          .collection("attendance_late_approvals")
          .findOne({
            employeeId,
            dateKey: indiaNow.dateKey,
            status: "approved",
            usedAt: null,
          });
      }

      isAutomaticHalfDay =
        isLate &&
        !priorApproval &&
        policy.afterCutoffHalfDay === true;

      if (isLate && !priorApproval && !isAutomaticHalfDay) {
        return fail(
          "You need prior manager approval to check in after your cutoff time.",
          403
        );
      }

      requiredWorkingMinutes = isAutomaticHalfDay
        ? null
        : timings.requiredWorkingMinutes;
    }

    const now = new Date();

    // Claim an approved late-arrival request before inserting attendance.
    if (priorApproval) {
      const claim = await db
        .collection("attendance_late_approvals")
        .updateOne(
          {
            _id: priorApproval._id,
            status: "approved",
            usedAt: null,
          },
          {
            $set: {
              usedAt: now,
              updatedAt: now,
            },
          }
        );

      if (claim.modifiedCount !== 1) {
        return fail(
          "This late-arrival approval has already been used.",
          409
        );
      }

      claimedApprovalId = priorApproval._id;
      claimedAt = now;
    }

    const attendance = {
      employeeId,
      employeeName: employee.name || employee.fullName || "",
      employeeCode: employee.employeeCode || "",
      departmentId: employee.departmentId || null,
      reportingManagerId: employee.reportingManagerId || null,

      dateKey: indiaNow.dateKey,
      attendanceType: mode,
      checkInMethod: mode,

      isSaturdayWfh,

      checkIn: {
        time: indiaNow.time,
        timestamp: now,
        latitude: Number(latitude),
        longitude: Number(longitude),
        distanceFromOffice:
          distanceFromOffice === null
            ? null
            : Math.round(distanceFromOffice),
      },

      status: isAutomaticHalfDay
        ? "half_day"
        : isLate
          ? "late"
          : "present",

      attendanceDuration: isAutomaticHalfDay
        ? "half_day"
        : "full_day",

      isAutomaticHalfDay,
      isLate,

      requiresLateApproval: false,
      lateApprovalStatus: priorApproval
        ? "approved"
        : "not_required",

      lateApproval: {
        status: priorApproval ? "approved" : "not_required",
        approvalId: priorApproval?._id || null,
        reviewedBy: priorApproval?.reviewedBy || null,
        reviewedAt: priorApproval?.reviewedAt || null,
        remarks: priorApproval?.remarks || null,
      },

      requiredWorkingMinutes,

      workedMinutes: 0,
      breakMinutes: 0,

      leaveStatus:
        workday.reason === "APPROVED_HALF_DAY_LEAVE"
          ? "half_day_leave"
          : "none",

      leaveId: workday.leave?.id
        ? new ObjectId(workday.leave.id)
        : null,

      halfDayPeriod: workday.leave?.halfDayPeriod || null,

      checkOut: null,
      createdAt: now,
      updatedAt: now,
    };

    const result = await attendanceCollection.insertOne(attendance);

    if (priorApproval) {
      await db.collection("attendance_late_approvals").updateOne(
        { _id: priorApproval._id, usedAt: now },
        {
          $set: {
            attendanceId: result.insertedId,
            updatedAt: new Date(),
          },
        }
      );
    }
// Notify reporting manager after successful check-in.
await notifyManagerOnCheckIn(db, employee, {
  ...attendance,
  _id: result.insertedId,
});
    return NextResponse.json(
      {
        success: true,
        message: isSaturdayWfh
          ? "Saturday WFH check-in successful. You need to complete 6 working hours."
          : isAutomaticHalfDay
            ? "Checked in successfully. Your attendance is marked as half-day."
            : `${mode === "office" ? "Office" : "Web"} check-in successful.`,
        attendance: {
          id: result.insertedId.toString(),
          dateKey: attendance.dateKey,
          checkInTime: attendance.checkIn.time,
          mode,
          status: attendance.status,
          isLate,
          isAutomaticHalfDay,
          isSaturdayWfh,
          requiredWorkingMinutes,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    // Release a claimed approval if attendance insertion fails.
    if (claimedApprovalId && db) {
      await db.collection("attendance_late_approvals").updateOne(
        {
          _id: claimedApprovalId,
          usedAt: claimedAt,
          attendanceId: null,
        },
        {
          $set: {
            usedAt: null,
            updatedAt: new Date(),
          },
        }
      ).catch(() => {});
    }

    if (error.code === 11000) {
      return fail("You have already checked in today.", 409);
    }

    if (error.message === "UNAUTHORIZED") return fail("Please log in.", 401);
    if (error.message === "FORBIDDEN") return fail("Access denied.", 403);

    console.error("Attendance check-in error:", error);
    return fail("Unable to check in.", 500);
  }
}
