
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { connectDB } from "@/lib/mongodb";
import { requireRole } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";

import {
  getAttendancePolicy,
  getDistanceInMeters,
  getIndiaDateTime,
  validateCoordinates,
} from "@/lib/attendance/helpers";

import { getOrCreateLeaveBalance } from "@/lib/leaves/helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fail(message, status = 400) {
  return NextResponse.json(
    { success: false, message },
    { status }
  );
}

function formatMinutes(minutes) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours && remainingMinutes) {
    return `${hours} hours ${remainingMinutes} minutes`;
  }

  if (hours) return `${hours} hours`;

  return `${remainingMinutes} minutes`;
}

/**
 * Deducts 0.5 annual leave exactly once per employee/date.
 *
 * automaticDeductionKeys is an idempotency field on the
 * existing leave_balances document.
 *
 * Negative balances are allowed.
 */
async function deductAutomaticHalfDay(
  db,
  employee,
  dateKey
) {
  const year = Number(dateKey.slice(0, 4));

  const balance = await getOrCreateLeaveBalance(
    db,
    employee,
    year
  );

  if (!balance?._id) {
    throw new Error("Unable to retrieve annual leave balance.");
  }

  const deductionKey = `early_checkout_half_day_${dateKey}`;

  const result = await db.collection("leave_balances").updateOne(
    {
      _id: balance._id,
      automaticDeductionKeys: { $ne: deductionKey },
    },
    {
      $inc: {
        used: 0.5,
        balance: -0.5,
      },
      $addToSet: {
        automaticDeductionKeys: deductionKey,
      },
      $set: {
        updatedAt: new Date(),
      },
    }
  );

  if (result.modifiedCount === 1) {
    return {
      deducted: true,
      alreadyDeducted: false,
      balanceId: balance._id,
    };
  }

  // A previous attempt may have deducted the leave
  // but failed before saving the attendance checkout.
  const currentBalance = await db.collection("leave_balances").findOne({
    _id: balance._id,
    automaticDeductionKeys: deductionKey,
  });

  if (!currentBalance) {
    throw new Error("Unable to record automatic half-day deduction.");
  }

  return {
    deducted: false,
    alreadyDeducted: true,
    balanceId: balance._id,
  };
}

export async function POST(request) {
  try {
    const user = await requireRole([
      ROLES.EMPLOYEE,
      ROLES.MANAGER,
      ROLES.HR,
      ROLES.ADMIN,
    ]);

    const body = await request.json().catch(() => null);

    if (!body) {
      return fail("Invalid request body.");
    }

    const { mode, latitude, longitude } = body;

    if (!["office", "web"].includes(mode)) {
      return fail("Invalid attendance mode.");
    }

    if (!validateCoordinates(latitude, longitude)) {
      return fail(
        "Please allow location access and try again."
      );
    }

    const db = await connectDB();

    const employeeId = new ObjectId(user._id);

    const employee = await db.collection("users").findOne({
      _id: employeeId,
      status: "active",
    });

    if (!employee) {
      return fail("Active employee not found.", 404);
    }

    const policy = await getAttendancePolicy(db);

    const now = new Date();
    const indiaNow = getIndiaDateTime(now);

    const attendanceCollection = db.collection("attendance");

    // --------------------------------
    // FIND TODAY'S ATTENDANCE
    // --------------------------------

    const attendance = await attendanceCollection.findOne({
      employeeId,
      dateKey: indiaNow.dateKey,
    });

    if (!attendance) {
      return fail(
        "You have not checked in today.",
        404
      );
    }

    if (attendance.checkOut?.timestamp) {
      return fail(
        "You have already checked out today.",
        409
      );
    }

    if (attendance.attendanceType !== mode) {
      return fail(
        `You checked in using ${attendance.attendanceType} attendance. Please use the same mode to check out.`
      );
    }

    // Saturday WFH must use Web Out.
    if (attendance.isSaturdayWfh === true && mode !== "web") {
      return fail(
        "Saturday WFH attendance must be checked out using Web Out."
      );
    }

    // --------------------------------
    // LOCATION VALIDATION
    // --------------------------------

    const numericLatitude = Number(latitude);
    const numericLongitude = Number(longitude);

    let distanceFromOffice = null;

    if (mode === "office") {
      const officeLatitude = Number(policy.officeLatitude);
      const officeLongitude = Number(policy.officeLongitude);

      if (
        !Number.isFinite(officeLatitude) ||
        !Number.isFinite(officeLongitude)
      ) {
        return fail(
          "Office location is not configured correctly.",
          500
        );
      }

      distanceFromOffice = getDistanceInMeters(
        numericLatitude,
        numericLongitude,
        officeLatitude,
        officeLongitude
      );

      if (
        !Number.isFinite(distanceFromOffice) ||
        distanceFromOffice > 100
      ) {
        return fail(
          `You are ${Math.round(distanceFromOffice || 0)} metres away. Office checkout is allowed only within 100 metres.`,
          403
        );
      }
    }

    // Web Out records GPS without a home-location restriction.

    // --------------------------------
    // WORKING MINUTES
    // --------------------------------

    if (!attendance.checkIn?.timestamp) {
      return fail(
        "Check-in timestamp is missing. Please contact HR."
      );
    }

    const checkInTimestamp = new Date(
      attendance.checkIn.timestamp
    ).getTime();

    if (
      !Number.isFinite(checkInTimestamp) ||
      now.getTime() <= checkInTimestamp
    ) {
      return fail("Invalid check-in time.");
    }

    const elapsedMinutes = Math.floor(
      (now.getTime() - checkInTimestamp) / 60000
    );

    const breakMinutes = Number(
      attendance.breakMinutes ?? 0
    );

    if (
      !Number.isFinite(breakMinutes) ||
      breakMinutes < 0
    ) {
      return fail(
        "Invalid break duration. Please contact HR."
      );
    }

    const workedMinutes = Math.max(
      0,
      elapsedMinutes - breakMinutes
    );

    // --------------------------------
    // SATURDAY WFH
    // --------------------------------

    // Saturday WFH is completely excluded from the
    // 390-minute automatic half-day and leave deduction.
    // Its existing 360-minute requirement remains.
    if (attendance.isSaturdayWfh === true) {
      const requiredMinutes = 360;

      if (workedMinutes < requiredMinutes) {
        return fail(
          `You have not completed your Saturday WFH hours. Remaining: ${formatMinutes(requiredMinutes - workedMinutes)}.`
        );
      }
    }

    // --------------------------------
    // AUTOMATIC HALF-DAY
    // --------------------------------

    const alreadyHalfDayDueToLateArrival =
      attendance.isAutomaticHalfDay === true;

    // An approved half-day leave has already been deducted
    // through the leave approval process. Do not deduct again.
    const alreadyHasApprovedHalfDayLeave =
      attendance.leaveStatus === "half_day_leave";

    const shouldMarkHalfDay =
      attendance.isSaturdayWfh !== true &&
      !alreadyHalfDayDueToLateArrival &&
      !alreadyHasApprovedHalfDayLeave &&
      workedMinutes < 390;

    let deductionResult = null;

    if (shouldMarkHalfDay) {
      deductionResult = await deductAutomaticHalfDay(
        db,
        employee,
        indiaNow.dateKey
      );
    }

    // --------------------------------
    // CHECKOUT RECORD
    // --------------------------------

    const checkOut = {
      time: indiaNow.time,
      timestamp: now,
      latitude: numericLatitude,
      longitude: numericLongitude,
      distanceFromOffice:
        distanceFromOffice === null
          ? null
          : Math.round(distanceFromOffice),
    };

    const updateFields = {
      checkOut,
      workedMinutes,
      breakMinutes,
      updatedAt: now,
    };

    if (shouldMarkHalfDay) {
      updateFields.status = "half_day";
      updateFields.attendanceDuration = "half_day";
      updateFields.isHalfDay = true;

      updateFields.halfDayReason =
        "LESS_THAN_390_MINUTES";

      updateFields.halfDayLeaveDeducted = 0.5;
      updateFields.halfDayLeaveDeductionType =
        "automatic_early_checkout";

      updateFields.halfDayLeaveDeductedAt = now;

      updateFields.halfDayLeaveDeductionKey =
        `early_checkout_half_day_${indiaNow.dateKey}`;
    }

    // --------------------------------
    // SAVE CHECKOUT ATOMICALLY
    // --------------------------------

    const result = await attendanceCollection.updateOne(
      {
        _id: attendance._id,
        employeeId,
        dateKey: indiaNow.dateKey,
        "checkIn.timestamp": attendance.checkIn.timestamp,
        $or: [
          { checkOut: null },
          { checkOut: { $exists: false } },
        ],
      },
      {
        $set: updateFields,
      }
    );

    if (result.modifiedCount !== 1) {
      return fail(
        "Checkout was already recorded or attendance was updated. Please refresh.",
        409
      );
    }

    // --------------------------------
    // SUCCESS RESPONSE
    // --------------------------------

    let message;

    if (attendance.isSaturdayWfh === true) {
      message =
        "Saturday WFH checkout successful. Six working hours completed.";
    } else if (alreadyHalfDayDueToLateArrival) {
      message =
        "Checkout successful. Your attendance was already marked half-day due to late arrival. No additional leave deducted.";
    } else if (alreadyHasApprovedHalfDayLeave) {
      message =
        "Checkout successful. Your approved half-day leave remains unchanged. No additional leave deducted.";
    } else if (shouldMarkHalfDay) {
      message = deductionResult.deducted
        ? "Checkout successful. Half-day attendance marked and 0.5 annual leave deducted."
        : "Checkout successful. Half-day attendance marked. The 0.5 annual leave deduction was already recorded.";
    } else {
      message = `${
        mode === "office" ? "Office" : "Web"
      } checkout successful.`;
    }

    const updatedBalance = shouldMarkHalfDay
      ? await db.collection("leave_balances").findOne({
          _id: deductionResult.balanceId,
        })
      : null;

    return NextResponse.json({
      success: true,
      message,
      attendance: {
        checkOutTime: checkOut.time,
        workedMinutes,
        breakMinutes,
        isSaturdayWfh: Boolean(attendance.isSaturdayWfh),
        isAutomaticHalfDay: alreadyHalfDayDueToLateArrival,
        isHalfDay:
          shouldMarkHalfDay ||
          alreadyHalfDayDueToLateArrival ||
          alreadyHasApprovedHalfDayLeave,
        halfDayLeaveDeducted: shouldMarkHalfDay ? 0.5 : 0,
      },
      balance: updatedBalance
        ? {
            total: updatedBalance.total,
            used: updatedBalance.used,
            balance: updatedBalance.balance,
          }
        : null,
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return fail("Please log in.", 401);
    }

    if (error.message === "FORBIDDEN") {
      return fail("Access denied.", 403);
    }

    console.error(
      "Attendance checkout error:",
      error
    );

    return fail("Unable to check out.", 500);
  }
}
