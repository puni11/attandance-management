
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { connectDB } from "@/lib/mongodb";
import { requireRole } from "@/lib/permissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RECOVERY_DELAY_MS = 5 * 60 * 1000;

function getTime(value) {
  return value?.time || null;
}

function sameTime(a, b) {
  return (a || null) === (b || null);
}

function matchesTimes(attendance, checkIn, checkOut) {
  return (
    sameTime(getTime(attendance?.checkIn), checkIn) &&
    sameTime(getTime(attendance?.checkOut), checkOut)
  );
}

function getStaleBefore() {
  return new Date(Date.now() - RECOVERY_DELAY_MS);
}

export async function GET() {
  try {
    await requireRole(["admin"]);

    const db = await connectDB();
    const staleBefore = getStaleBefore();

    const requests = await db
      .collection("attendance_correction_requests")
      .aggregate([
        {
          $match: {
            status: "processing",
            processingAt: {
              $type: "date",
              $lte: staleBefore,
            },
          },
        },
        {
          $lookup: {
            from: "users",
            localField: "employeeId",
            foreignField: "_id",
            as: "employee",
          },
        },
        {
          $unwind: {
            path: "$employee",
            preserveNullAndEmptyArrays: true,
          },
        },
        { $sort: { processingAt: 1 } },
        {
          $project: {
            employeeId: 1,
            employeeName: {
              $ifNull: [
                "$employee.name",
                { $ifNull: ["$employee.fullName", "$employeeName"] },
              ],
            },
            employeeCode: {
              $ifNull: ["$employee.employeeCode", "$employeeCode"],
            },
            dateKey: 1,
            correctionType: 1,
            original: 1,
            requested: 1,
            reason: 1,
            processingBy: 1,
            processingAt: 1,
            attendanceId: 1,
            updatedAt: 1,
          },
        },
      ])
      .toArray();

    return NextResponse.json({
      success: true,
      requests: requests.map((item) => ({
        ...item,
        _id: String(item._id),
        employeeId: String(item.employeeId),
        processingBy: item.processingBy
          ? String(item.processingBy)
          : null,
        attendanceId: item.attendanceId
          ? String(item.attendanceId)
          : null,
      })),
    });
  } catch (error) {
    console.error("Correction recovery GET error:", error);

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
            ? "Unable to load recovery requests."
            : error.message,
      },
      { status }
    );
  }
}

export async function PATCH(request) {
  try {
    const user = await requireRole(["admin"]);

    const body = await request.json();
    const { id, action } = body;

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid correction request ID." },
        { status: 400 }
      );
    }

    if (!["finalize", "release"].includes(action)) {
      return NextResponse.json(
        { success: false, message: "Invalid recovery action." },
        { status: 400 }
      );
    }

    const db = await connectDB();

    const requestsCollection = db.collection(
      "attendance_correction_requests"
    );
    const attendanceCollection = db.collection("attendance");
    const auditCollection = db.collection("attendance_audit_logs");

    const correctionId = new ObjectId(id);
    const staleBefore = getStaleBefore();

    // Only recover requests that have been processing for at least 5 minutes.
    const correction = await requestsCollection.findOne({
      _id: correctionId,
      status: "processing",
      processingAt: {
        $type: "date",
        $lte: staleBefore,
      },
    });

    if (!correction) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This request is not eligible for recovery. It may still be processing, or it may already have been handled. Refresh and try again later.",
        },
        { status: 409 }
      );
    }

    let attendance = null;

    if (correction.attendanceId) {
      attendance = await attendanceCollection.findOne({
        _id: correction.attendanceId,
        employeeId: correction.employeeId,
        dateKey: correction.dateKey,
      });

      if (!attendance) {
        return NextResponse.json(
          {
            success: false,
            message:
              "The linked attendance record was not found. Manual investigation is required.",
          },
          { status: 409 }
        );
      }
    } else {
      attendance = await attendanceCollection.findOne({
        employeeId: correction.employeeId,
        dateKey: correction.dateKey,
      });
    }

    const originalCheckIn = correction.original?.checkIn || null;
    const originalCheckOut = correction.original?.checkOut || null;

    const targetCheckIn =
      correction.requested?.checkIn || originalCheckIn;

    const targetCheckOut =
      correction.requested?.checkOut || originalCheckOut;

    const attendanceMatchesOriginal = attendance
      ? matchesTimes(
          attendance,
          originalCheckIn,
          originalCheckOut
        )
      : !originalCheckIn && !originalCheckOut;

    const attendanceMatchesRequested =
      Boolean(attendance) &&
      matchesTimes(
        attendance,
        targetCheckIn,
        targetCheckOut
      );

    const now = new Date();

    // Include the stale threshold in the update itself.
    // This prevents recovery if the request is no longer eligible.
    const staleProcessingFilter = {
      _id: correctionId,
      status: "processing",
      processingAt: {
        $type: "date",
        $lte: staleBefore,
      },
    };

    if (action === "finalize") {
      if (!attendanceMatchesRequested) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Attendance does not match the requested corrected timings. Automatic finalization is unsafe.",
          },
          { status: 409 }
        );
      }

      const result = await requestsCollection.updateOne(
        staleProcessingFilter,
        {
          $set: {
            status: "approved",
            attendanceId: attendance._id,
            reviewedBy: user._id,
            reviewedAt: now,
            reviewRemarks:
              "Recovered and finalized by administrator after verifying attendance.",
            updatedAt: now,
            recoveredBy: user._id,
            recoveredAt: now,
          },
          $unset: {
            processingBy: "",
            processingAt: "",
          },
        }
      );

      if (result.modifiedCount !== 1) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Request changed during recovery. Refresh and retry.",
          },
          { status: 409 }
        );
      }

      try {
        await auditCollection.insertOne({
          action: "attendance_correction_recovered",
          attendanceId: attendance._id,
          correctionRequestId: correction._id,
          employeeId: correction.employeeId,
          dateKey: correction.dateKey,
          performedBy: user._id,
          performedByRole: user.role,
          recoveryAction: "finalize",
          before: correction.original,
          after: {
            checkIn: targetCheckIn,
            checkOut: targetCheckOut,
            workedMinutes: attendance.workedMinutes ?? null,
          },
          createdAt: now,
        });
      } catch (auditError) {
        console.error("Recovery audit log failed:", auditError);
      }

      return NextResponse.json({
        success: true,
        message:
          "Correction request successfully finalized as approved.",
        status: "approved",
      });
    }

    // Release only when attendance still matches the original values.
    if (!attendanceMatchesOriginal) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Attendance has changed from its original values. Releasing this request could cause duplicate or incorrect attendance updates.",
        },
        { status: 409 }
      );
    }

    const result = await requestsCollection.updateOne(
      staleProcessingFilter,
      {
        $set: {
          status: "pending",
          updatedAt: now,
          recoveryNote:
            "Returned to pending by administrator after verifying attendance was not changed.",
          recoveredBy: user._id,
          recoveredAt: now,
        },
        $unset: {
          processingBy: "",
          processingAt: "",
        },
      }
    );

    if (result.modifiedCount !== 1) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Request changed during recovery. Refresh and retry.",
        },
        { status: 409 }
      );
    }

    try {
      await auditCollection.insertOne({
        action: "attendance_correction_recovery_released",
        attendanceId: attendance?._id || null,
        correctionRequestId: correction._id,
        employeeId: correction.employeeId,
        dateKey: correction.dateKey,
        performedBy: user._id,
        performedByRole: user.role,
        recoveryAction: "release",
        before: correction.original,
        requested: correction.requested,
        createdAt: now,
      });
    } catch (auditError) {
      console.error("Recovery audit log failed:", auditError);
    }

    return NextResponse.json({
      success: true,
      message: "Correction request returned to pending.",
      status: "pending",
    });
  } catch (error) {
    console.error("Correction recovery PATCH error:", error);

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
            ? "Unable to recover correction request."
            : error.message,
      },
      { status }
    );
  }
}
