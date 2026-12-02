
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { connectDB } from "@/lib/mongodb";
import { requireRole } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";

function fail(message, status = 400) {
  return NextResponse.json({ success: false, message }, { status });
}

function validDate(value) {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export async function GET(request) {
  try {
    const user = await requireRole([
      ROLES.EMPLOYEE,
      ROLES.MANAGER,
      ROLES.HR,
      ROLES.ADMIN,
    ]);

    const { searchParams } = new URL(request.url);

    const from = searchParams.get("from") || "";
    const to = searchParams.get("to") || "";
    const mode = searchParams.get("mode") || "";
    const status = searchParams.get("status") || "";

    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(
      50,
      Math.max(1, Number(searchParams.get("limit") || 10))
    );

    if (!validDate(from) || !validDate(to)) {
      return fail("Invalid date filter.");
    }

    if (from && to && from > to) {
      return fail("Start date cannot be after end date.");
    }

    if (mode && !["office", "web"].includes(mode)) {
      return fail("Invalid attendance mode.");
    }

    if (
      status &&
      !["present", "late", "half_day"].includes(status)
    ) {
      return fail("Invalid attendance status.");
    }

    if (!Number.isInteger(page) || !Number.isInteger(limit)) {
      return fail("Invalid pagination values.");
    }

    const db = await connectDB();

    // History page displays the logged-in user's own attendance.
    const filter = {
      employeeId: new ObjectId(user._id),
    };

    if (from || to) {
      filter.dateKey = {};

      if (from) filter.dateKey.$gte = from;
      if (to) filter.dateKey.$lte = to;
    }

    if (mode) {
      filter.attendanceType = mode;
    }

    if (status) {
      filter.status = status;
    }

    const collection = db.collection("attendance");

    const [records, total, summary] = await Promise.all([
      collection
        .find(filter)
        .sort({ dateKey: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),

      collection.countDocuments(filter),

      collection.aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            totalDays: { $sum: 1 },
            presentDays: {
              $sum: {
                $cond: [{ $eq: ["$status", "present"] }, 1, 0],
              },
            },
            lateDays: {
              $sum: {
                $cond: [{ $eq: ["$status", "late"] }, 1, 0],
              },
            },
            halfDays: {
              $sum: {
                $cond: [{ $eq: ["$status", "half_day"] }, 1, 0],
              },
            },
            totalWorkedMinutes: {
              $sum: { $ifNull: ["$workedMinutes", 0] },
            },
          },
        },
      ]).toArray(),
    ]);

    const attendance = records.map((record) => ({
      ...record,
      _id: record._id.toString(),
      employeeId: record.employeeId.toString(),
      departmentId: record.departmentId?.toString() || null,
      reportingManagerId:
        record.reportingManagerId?.toString() || null,
      leaveId: record.leaveId?.toString() || null,
      lateApproval: record.lateApproval
        ? {
            ...record.lateApproval,
            approvalId:
              record.lateApproval.approvalId?.toString() || null,
            reviewedBy:
              record.lateApproval.reviewedBy?.toString() || null,
          }
        : null,
    }));

    const totals = summary[0] || {
      totalDays: 0,
      presentDays: 0,
      lateDays: 0,
      halfDays: 0,
      totalWorkedMinutes: 0,
    };

    return NextResponse.json({
      success: true,
      attendance,
      summary: totals,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return fail("Please log in.", 401);
    }

    if (error.message === "FORBIDDEN") {
      return fail("You do not have permission.", 403);
    }

    console.error("Attendance history GET error:", error);
    return fail("Unable to load attendance history.", 500);
  }
}
