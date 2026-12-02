
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { requireRole } from "@/lib/permissions";
import { connectDB } from "@/lib/mongodb";

import {
  getAttendancePolicy,
  getEmployeeOfficeTimings,
  timeToMinutes,
} from "@/lib/attendance/helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REVIEW_ROLES = ["manager", "hr", "admin"];

function getTime(value) {
  return value?.time || null;
}

function makeIndiaTimestamp(dateKey, time) {
  return new Date(`${dateKey}T${time}:00+05:30`);
}

function calculateWorkedMinutes(checkIn, checkOut, breakMinutes = 0) {
  if (!checkIn || !checkOut) return 0;

  const start = makeIndiaTimestamp(checkIn.dateKey, checkIn.time);
  const end = makeIndiaTimestamp(checkOut.dateKey, checkOut.time);

  return Math.max(
    0,
    Math.floor((end.getTime() - start.getTime()) / 60000) -
      Number(breakMinutes || 0)
  );
}

function getWeekday(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);

  return new Date(
    Date.UTC(year, month - 1, day, 12)
  ).getUTCDay();
}

async function writeAuditLog(collection, document) {
  try {
    await collection.insertOne(document);
  } catch (error) {
    console.error(
      "Attendance correction audit log failed:",
      error
    );
  }
}

export async function PATCH(request, { params }) {
  let db;
  let correctionId;
  let claimed = false;
  let attendanceUpdated = false;
  let reviewerId = null;

  try {
    const user = await requireRole(REVIEW_ROLES);
    reviewerId = user._id;

    const { id } = await params;

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid correction request ID.",
        },
        { status: 400 }
      );
    }

    correctionId = new ObjectId(id);

    const body = await request.json();
    const action = body.action;
    const remarks = String(body.remarks || "").trim();

    if (!["approve", "reject"].includes(action)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid review action.",
        },
        { status: 400 }
      );
    }

    if (action === "reject" && remarks.length < 5) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Please provide a rejection reason of at least 5 characters.",
        },
        { status: 400 }
      );
    }

    if (remarks.length > 1000) {
      return NextResponse.json(
        {
          success: false,
          message: "Remarks cannot exceed 1000 characters.",
        },
        { status: 400 }
      );
    }

    db = await connectDB();

    const requestsCollection = db.collection(
      "attendance_correction_requests"
    );

    const attendanceCollection = db.collection("attendance");
    const auditCollection = db.collection("attendance_audit_logs");

    // Get pending correction request.
    const correction = await requestsCollection.findOne({
      _id: correctionId,
      status: "pending",
    });

    if (!correction) {
      return NextResponse.json(
        {
          success: false,
          message: "Correction request not found or already reviewed.",
        },
        { status: 409 }
      );
    }

    // Manager authorization.
    // Managers cannot approve their own requests.
    if (user.role === "manager") {
      if (
        String(correction.employeeId) === String(user._id) ||
        String(correction.reportingManagerId) !== String(user._id)
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "You are not authorized to review this request.",
          },
          { status: 403 }
        );
      }

      const employee = await db.collection("users").findOne({
        _id: correction.employeeId,
        status: "active",
        reportingManagerId: user._id,
      });

      if (!employee) {
        return NextResponse.json(
          {
            success: false,
            message: "You are not authorized to review this request.",
          },
          { status: 403 }
        );
      }
    }

    const now = new Date();

    // Claim request to prevent simultaneous processing.
    const claimResult = await requestsCollection.updateOne(
      {
        _id: correctionId,
        status: "pending",
      },
      {
        $set: {
          status: "processing",
          processingBy: user._id,
          processingAt: now,
          updatedAt: now,
        },
      }
    );

    if (claimResult.modifiedCount !== 1) {
      return NextResponse.json(
        {
          success: false,
          message: "This correction request is already being reviewed.",
        },
        { status: 409 }
      );
    }

    claimed = true;

    // --------------------------------
    // REJECT REQUEST
    // --------------------------------

    if (action === "reject") {
      const updateResult = await requestsCollection.updateOne(
        {
          _id: correctionId,
          status: "processing",
          processingBy: user._id,
        },
        {
          $set: {
            status: "rejected",
            reviewedBy: user._id,
            reviewedAt: now,
            reviewRemarks: remarks,
            updatedAt: now,
          },
          $unset: {
            processingBy: "",
            processingAt: "",
          },
        }
      );

      if (updateResult.modifiedCount !== 1) {
        throw new Error("REVIEW_FINALIZATION_FAILED");
      }

      await writeAuditLog(auditCollection, {
        action: "attendance_correction_rejected",
        attendanceId: correction.attendanceId || null,
        correctionRequestId: correction._id,
        employeeId: correction.employeeId,
        dateKey: correction.dateKey,
        performedBy: user._id,
        performedByRole: user.role,
        reason: remarks,
        before: correction.original,
        requested: correction.requested,
        createdAt: now,
      });

      claimed = false;

      return NextResponse.json({
        success: true,
        status: "rejected",
        message: "Correction request rejected.",
      });
    }

    // --------------------------------
    // APPROVE REQUEST
    // --------------------------------

    // Get employee details.
    const employee = await db.collection("users").findOne({
      _id: correction.employeeId,
      status: "active",
    });

    if (!employee) {
      throw new Error("EMPLOYEE_NOT_FOUND");
    }

    // IMPORTANT:
    // No holiday, Sunday or weekly-off validation here.
    // Employees can submit corrections for days they actually worked.

    const policy = await getAttendancePolicy(db);

    const weekday = getWeekday(correction.dateKey);

    const isSaturdayWfh =
      weekday === 6 &&
      employee.workSchedule?.saturday?.enabled === true &&
      employee.workSchedule?.saturday?.mode === "wfh";

    // --------------------------------
    // FIND EXISTING ATTENDANCE
    // --------------------------------

    let attendance = null;

    if (correction.attendanceId) {
      attendance = await attendanceCollection.findOne({
        _id: correction.attendanceId,
        employeeId: correction.employeeId,
        dateKey: correction.dateKey,
      });

      if (!attendance) {
        throw new Error("ATTENDANCE_NOT_FOUND");
      }
    } else {
      attendance = await attendanceCollection.findOne({
        employeeId: correction.employeeId,
        dateKey: correction.dateKey,
      });
    }

    // Verify attendance has not changed since request submission.
    if (
      getTime(attendance?.checkIn) !==
        (correction.original?.checkIn || null) ||
      getTime(attendance?.checkOut) !==
        (correction.original?.checkOut || null)
    ) {
      throw new Error("ATTENDANCE_CHANGED");
    }

    const requestedCheckIn = correction.requested?.checkIn || null;
    const requestedCheckOut = correction.requested?.checkOut || null;

    const finalCheckIn =
      requestedCheckIn || getTime(attendance?.checkIn);

    const finalCheckOut =
      requestedCheckOut || getTime(attendance?.checkOut);

    if (!finalCheckIn) {
      throw new Error("CHECK_IN_REQUIRED");
    }

    if (finalCheckOut && finalCheckOut <= finalCheckIn) {
      throw new Error("INVALID_CORRECTION_TIMES");
    }

    // --------------------------------
    // APPLY EMPLOYEE ATTENDANCE RULES
    // --------------------------------

    let isLate = false;
    let isAutomaticHalfDay = false;
    let priorApproval = null;
    let requiredWorkingMinutes = 480;

    if (isSaturdayWfh) {
      // Saturday WFH requires 6 hours.
      requiredWorkingMinutes = 360;
    } else {
      const timings = getEmployeeOfficeTimings(employee, policy);

      const checkInMinutes = timeToMinutes(finalCheckIn);
      const startMinutes = timeToMinutes(timings.officeStartTime);

      const cutoffMinutes =
        startMinutes + timings.gracePeriodMinutes;

      if (
        checkInMinutes === null ||
        startMinutes === null ||
        !Number.isFinite(cutoffMinutes)
      ) {
        throw new Error("EMPLOYEE_TIMING_INVALID");
      }

      // Late only after employee-specific start time + grace period.
      isLate = checkInMinutes > cutoffMinutes;

      // Check approved late-arrival approval for this date.
      if (isLate) {
        priorApproval = await db
          .collection("attendance_late_approvals")
          .findOne({
            employeeId: correction.employeeId,
            dateKey: correction.dateKey,
            status: "approved",
          });
      }

      // Unapproved late arrival follows automatic half-day policy.
      isAutomaticHalfDay =
        isLate &&
        !priorApproval &&
        policy.afterCutoffHalfDay === true;

      if (isLate && !priorApproval && !isAutomaticHalfDay) {
        throw new Error("LATE_APPROVAL_REQUIRED");
      }

      // Approved late arrival still requires only 480 minutes.
      requiredWorkingMinutes = isAutomaticHalfDay
        ? null
        : timings.requiredWorkingMinutes || 480;
    }

    // --------------------------------
    // BUILD CORRECTED ATTENDANCE
    // --------------------------------

    const checkIn = {
      ...(attendance?.checkIn || {}),
      time: finalCheckIn,
      timestamp: makeIndiaTimestamp(
        correction.dateKey,
        finalCheckIn
      ),
      source: "manual_correction",
      correctedBy: user._id,
      correctedAt: now,
    };

    const checkOut = finalCheckOut
      ? {
          ...(attendance?.checkOut || {}),
          time: finalCheckOut,
          timestamp: makeIndiaTimestamp(
            correction.dateKey,
            finalCheckOut
          ),
          source: "manual_correction",
          correctedBy: user._id,
          correctedAt: now,
        }
      : null;

    const breakMinutes = Number(attendance?.breakMinutes || 0);

    const workedMinutes = checkOut
      ? calculateWorkedMinutes(
          {
            dateKey: correction.dateKey,
            time: finalCheckIn,
          },
          {
            dateKey: correction.dateKey,
            time: finalCheckOut,
          },
          breakMinutes
        )
      : 0;

    const attendanceStatus = isAutomaticHalfDay
      ? "half_day"
      : isLate
        ? "late"
        : "present";

    // Preserve existing attendance duration unless this is an
    // automatic half-day. No special holiday full-day credit.
    const attendanceDuration = isAutomaticHalfDay
      ? "half_day"
      : attendance?.attendanceDuration || "full_day";

    const attendanceUpdate = {
      employeeId: correction.employeeId,
      employeeName: employee.name || employee.fullName || "",
      employeeCode: employee.employeeCode || "",
      departmentId: employee.departmentId || null,
      reportingManagerId: employee.reportingManagerId || null,

      dateKey: correction.dateKey,

      checkIn,
      checkOut,

      status: attendanceStatus,
      attendanceDuration,

      isLate,
      isAutomaticHalfDay,
      isHalfDay: isAutomaticHalfDay,

      isSaturdayWfh,

      requiredWorkingMinutes,
      workedMinutes,
      breakMinutes,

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

      // Preserve existing leave information.
      // Do not query holidays or workday status.
      leaveStatus: attendance?.leaveStatus || "none",
      leaveId: attendance?.leaveId || null,
      halfDayPeriod: attendance?.halfDayPeriod || null,

      manualCorrection: true,
      updatedAt: now,
    };

    // --------------------------------
    // UPDATE OR CREATE ATTENDANCE
    // --------------------------------

    let attendanceId;

    if (attendance) {
      const attendanceResult = await attendanceCollection.updateOne(
        {
          _id: attendance._id,
          employeeId: correction.employeeId,
          dateKey: correction.dateKey,
          "checkIn.time": correction.original?.checkIn || null,
          "checkOut.time": correction.original?.checkOut || null,
        },
        {
          $set: attendanceUpdate,
        }
      );

      if (attendanceResult.matchedCount !== 1) {
        throw new Error("ATTENDANCE_CHANGED");
      }

      attendanceId = attendance._id;
      attendanceUpdated = true;
    } else {
      const insertResult = await attendanceCollection.insertOne({
        ...attendanceUpdate,
        attendanceType: "manual",
        checkInMethod: "manual",
        createdAt: now,
      });

      attendanceId = insertResult.insertedId;
      attendanceUpdated = true;
    }

    // --------------------------------
    // FINALIZE CORRECTION REQUEST
    // --------------------------------

    const approvalResult = await requestsCollection.updateOne(
      {
        _id: correctionId,
        status: "processing",
        processingBy: user._id,
      },
      {
        $set: {
          status: "approved",
          attendanceId,
          reviewedBy: user._id,
          reviewedAt: now,
          reviewRemarks: remarks,
          updatedAt: now,
        },
        $unset: {
          processingBy: "",
          processingAt: "",
        },
      }
    );

    if (approvalResult.modifiedCount !== 1) {
      throw new Error("REVIEW_FINALIZATION_FAILED");
    }

    claimed = false;

    // --------------------------------
    // AUDIT LOG
    // --------------------------------

    await writeAuditLog(auditCollection, {
      action: "attendance_corrected",
      attendanceId,
      correctionRequestId: correction._id,
      employeeId: correction.employeeId,
      dateKey: correction.dateKey,
      performedBy: user._id,
      performedByRole: user.role,
      reason: correction.reason,
      reviewRemarks: remarks,
      before: correction.original,
      after: {
        checkIn: finalCheckIn,
        checkOut: finalCheckOut,
        workedMinutes,
        status: attendanceStatus,
        attendanceDuration,
        isLate,
        isAutomaticHalfDay,
        isSaturdayWfh,
        requiredWorkingMinutes,
      },
      createdAt: now,
    });

    return NextResponse.json({
      success: true,
      status: "approved",
      attendanceId: String(attendanceId),
      attendanceStatus,
      attendanceDuration,
      isLate,
      isAutomaticHalfDay,
      isSaturdayWfh,
      requiredWorkingMinutes,
      workedMinutes,
      message: "Correction approved and attendance updated.",
    });
  } catch (error) {
    console.error("Correction review API error:", error);

    // Reset request only if attendance was not modified.
    if (claimed && !attendanceUpdated && db && correctionId) {
      try {
        await db
          .collection("attendance_correction_requests")
          .updateOne(
            {
              _id: correctionId,
              status: "processing",
              processingBy: reviewerId,
            },
            {
              $set: {
                status: "pending",
                updatedAt: new Date(),
              },
              $unset: {
                processingBy: "",
                processingAt: "",
              },
            }
          );
      } catch (resetError) {
        console.error(
          "Failed to reset correction request:",
          resetError
        );
      }
    }

    const knownErrors = {
      UNAUTHORIZED: 401,
      FORBIDDEN: 403,
      ATTENDANCE_NOT_FOUND: 404,
      ATTENDANCE_CHANGED: 409,
      CHECK_IN_REQUIRED: 400,
      INVALID_CORRECTION_TIMES: 400,
      EMPLOYEE_NOT_FOUND: 404,
      EMPLOYEE_TIMING_INVALID: 500,
      LATE_APPROVAL_REQUIRED: 403,
      REVIEW_FINALIZATION_FAILED: 500,
    };

    const status = knownErrors[error.message] || 500;

    const messages = {
      LATE_APPROVAL_REQUIRED:
        "This late arrival requires prior manager approval.",
      EMPLOYEE_TIMING_INVALID:
        "Employee attendance timing is not configured correctly.",
      REVIEW_FINALIZATION_FAILED:
        "Attendance was updated, but the correction request could not be finalized. Administrator review is required.",
    };

    const message =
      messages[error.message] ||
      (status === 500
        ? "Failed to process correction. Check server logs."
        : error.message.replaceAll("_", " ").toLowerCase());

    return NextResponse.json(
      {
        success: false,
        message,
      },
      { status }
    );
  }
}
