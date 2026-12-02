
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { requireRole } from "@/lib/permissions";
import { connectDB } from "@/lib/mongodb";
import { getIndiaDateTime } from "@/lib/attendance/helpers";
import { createAttendanceCorrectionSchema } from "@/lib/validations/attendance-correction";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_ROLES = ["employee", "manager", "hr", "admin"];

function serializeRequest(request) {
  return {
    ...request,
    _id: String(request._id),
    employeeId: String(request.employeeId),
    attendanceId: request.attendanceId
      ? String(request.attendanceId)
      : null,
    departmentId: request.departmentId
      ? String(request.departmentId)
      : null,
    reportingManagerId: request.reportingManagerId
      ? String(request.reportingManagerId)
      : null,
    reviewedBy: request.reviewedBy
      ? String(request.reviewedBy)
      : null,
  };
}

function getTime(value) {
  return value?.time || null;
}

export async function GET(request) {
  try {
    const user = await requireRole(ALLOWED_ROLES);
    const db = await connectDB();

    const { searchParams } = new URL(request.url);

    const status = searchParams.get("status") || "all";
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(
      100,
      Math.max(1, Number(searchParams.get("limit") || 20))
    );

    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      !["all", "pending", "approved", "rejected"].includes(status)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid filters." },
        { status: 400 }
      );
    }

    const filter = {};

    if (user.role === "manager") {
      filter.$or = [
        { employeeId: user._id },
        { reportingManagerId: user._id },
      ];
    } else if (user.role === "employee") {
      filter.employeeId = user._id;
    }

    if (status !== "all") {
      filter.status = status;
    }

    const collection = db.collection("attendance_correction_requests");

    const [requests, total] = await Promise.all([
      collection
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),

      collection.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      requests: requests.map(serializeRequest),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Correction requests GET error:", error);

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
            ? "Failed to load correction requests."
            : error.message,
      },
      { status }
    );
  }
}

export async function POST(request) {
  try {
    const user = await requireRole(ALLOWED_ROLES);
    const db = await connectDB();

    const body = await request.json();
    const validation = createAttendanceCorrectionSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Please check the submitted details.",
          errors: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = validation.data;
    const today = getIndiaDateTime().dateKey;

    if (data.dateKey > today) {
      return NextResponse.json(
        {
          success: false,
          message: "You cannot request attendance correction for a future date.",
        },
        { status: 400 }
      );
    }

    const employee = await db.collection("users").findOne({
      _id: user._id,
      status: "active",
    });

    if (!employee) {
      return NextResponse.json(
        { success: false, message: "Active employee account not found." },
        { status: 404 }
      );
    }

    const attendance = await db.collection("attendance").findOne({
      employeeId: employee._id,
      dateKey: data.dateKey,
    });

    const originalCheckIn = getTime(attendance?.checkIn);
    const originalCheckOut = getTime(attendance?.checkOut);

    if (
      data.correctionType === "missed_check_in" &&
      originalCheckIn
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "A check-in already exists for this date. Use incorrect timing instead.",
        },
        { status: 409 }
      );
    }

    if (
      data.correctionType === "missed_check_out" &&
      (!attendance || !originalCheckIn)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid check-in is required before requesting a missed checkout.",
        },
        { status: 400 }
      );
    }

    if (
      data.correctionType === "incorrect_timing" &&
      !attendance
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "No attendance record exists. Use the missed check-in request instead.",
        },
        { status: 400 }
      );
    }

    const requestedCheckIn =
      data.requestedCheckIn ?? null;

    const requestedCheckOut =
      data.requestedCheckOut ?? null;

    const effectiveCheckIn =
      requestedCheckIn || originalCheckIn;

    const effectiveCheckOut =
      requestedCheckOut || originalCheckOut;

    if (
      effectiveCheckIn &&
      effectiveCheckOut &&
      effectiveCheckOut <= effectiveCheckIn
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Check-out must be later than check-in.",
        },
        { status: 400 }
      );
    }

    const requestsCollection = db.collection(
      "attendance_correction_requests"
    );

    const existingPending = await requestsCollection.findOne({
      employeeId: employee._id,
      dateKey: data.dateKey,
      status: "pending",
    });

    if (existingPending) {
      return NextResponse.json(
        {
          success: false,
          message: "A pending correction request already exists for this date.",
        },
        { status: 409 }
      );
    }

    const now = new Date();

    const correctionRequest = {
      employeeId: employee._id,
      employeeName: employee.name || "",
      employeeCode: employee.employeeCode || "",
      departmentId: employee.departmentId || null,
      reportingManagerId: employee.reportingManagerId || null,

      attendanceId: attendance?._id || null,
      dateKey: data.dateKey,

      correctionType: data.correctionType,

      original: {
        checkIn: originalCheckIn,
        checkOut: originalCheckOut,
      },

      requested: {
        checkIn: requestedCheckIn,
        checkOut: requestedCheckOut,
      },

      reason: data.reason,

      status: "pending",

      reviewedBy: null,
      reviewedAt: null,
      reviewRemarks: null,

      createdAt: now,
      updatedAt: now,
    };

    const result = await requestsCollection.insertOne(
      correctionRequest
    );

    return NextResponse.json(
      {
        success: true,
        message: "Attendance correction request submitted successfully.",
        request: serializeRequest({
          ...correctionRequest,
          _id: result.insertedId,
        }),
      },
      { status: 201 }
    );
  } catch (error) {
    if (error.code === 11000) {
      return NextResponse.json(
        {
          success: false,
          message: "A pending correction request already exists for this date.",
        },
        { status: 409 }
      );
    }

    console.error("Correction request POST error:", error);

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
            ? "Failed to submit correction request."
            : error.message,
      },
      { status }
    );
  }
}
