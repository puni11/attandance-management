
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { requireRole } from "@/lib/permissions";
import { connectDB } from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_ROLES = ["employee", "manager", "hr", "admin"];

function serializeLog(log, employee, actor) {
  return {
    _id: String(log._id),
    action: log.action,
    dateKey: log.dateKey,
    employee: employee
      ? {
          id: String(employee._id),
          name: employee.name || "",
          employeeCode: employee.employeeCode || "",
        }
      : null,
    performedBy: actor
      ? {
          id: String(actor._id),
          name: actor.name || "",
          role: log.performedByRole || actor.role || "",
        }
      : null,
    correctionRequestId: log.correctionRequestId
      ? String(log.correctionRequestId)
      : null,
    attendanceId: log.attendanceId
      ? String(log.attendanceId)
      : null,
    reason: log.reason || "",
    reviewRemarks: log.reviewRemarks || "",
    before: log.before || null,
    after: log.after || null,
    requested: log.requested || null,
    createdAt: log.createdAt || null,
  };
}

function emptyResponse(page, limit) {
  return NextResponse.json({
    success: true,
    logs: [],
    pagination: {
      page,
      limit,
      total: 0,
      totalPages: 0,
    },
  });
}

export async function GET(request) {
  try {
    const user = await requireRole(ALLOWED_ROLES);
    const db = await connectDB();

    const { searchParams } = new URL(request.url);

    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(
      100,
      Math.max(1, Number(searchParams.get("limit") || 20))
    );

    const date = searchParams.get("date") || "";
    const action = searchParams.get("action") || "all";
    const employeeId = searchParams.get("employeeId") || "";

    if (!Number.isInteger(page) || !Number.isInteger(limit)) {
      return NextResponse.json(
        { success: false, message: "Invalid pagination values." },
        { status: 400 }
      );
    }

    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { success: false, message: "Invalid date filter." },
        { status: 400 }
      );
    }

    const allowedActions = [
      "all",
      "attendance_corrected",
      "attendance_correction_rejected",
    ];

    if (!allowedActions.includes(action)) {
      return NextResponse.json(
        { success: false, message: "Invalid audit action." },
        { status: 400 }
      );
    }

    const filter = {};

    if (date) filter.dateKey = date;

    if (action !== "all") {
      filter.action = action;
    }

    // Build the employee visibility scope first.
    // A query parameter must never be able to expand this scope.
    let allowedEmployeeIds = null;

    if (user.role === "employee") {
      const ownId = ObjectId.isValid(user._id)
        ? new ObjectId(user._id)
        : null;

      if (!ownId) {
        return NextResponse.json(
          { success: false, message: "Invalid user account." },
          { status: 400 }
        );
      }

      allowedEmployeeIds = [ownId];
    }

    if (user.role === "manager") {
      const managerId = ObjectId.isValid(user._id)
        ? new ObjectId(user._id)
        : null;

      if (!managerId) {
        return NextResponse.json(
          { success: false, message: "Invalid user account." },
          { status: 400 }
        );
      }

      const directReports = await db
        .collection("users")
        .find(
          {
            status: "active",
            reportingManagerId: managerId,
          },
          { projection: { _id: 1 } }
        )
        .toArray();

      allowedEmployeeIds = directReports.map((item) => item._id);
    }

    // Apply optional employee filter without bypassing role restrictions.
    if (employeeId) {
      if (!ObjectId.isValid(employeeId)) {
        return NextResponse.json(
          { success: false, message: "Invalid employee ID." },
          { status: 400 }
        );
      }

      const selectedEmployeeId = new ObjectId(employeeId);

      if (
        allowedEmployeeIds !== null &&
        !allowedEmployeeIds.some(
          (id) => String(id) === String(selectedEmployeeId)
        )
      ) {
        return emptyResponse(page, limit);
      }

      filter.employeeId = selectedEmployeeId;
    } else if (allowedEmployeeIds !== null) {
      filter.employeeId = { $in: allowedEmployeeIds };
    }

    const collection = db.collection("attendance_audit_logs");

    const [logs, total] = await Promise.all([
      collection
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),

      collection.countDocuments(filter),
    ]);

    const employeeIds = [
      ...new Set(logs.map((log) => String(log.employeeId))),
    ]
      .filter((id) => ObjectId.isValid(id))
      .map((id) => new ObjectId(id));

    const actorIds = [
      ...new Set(logs.map((log) => String(log.performedBy))),
    ]
      .filter((id) => ObjectId.isValid(id))
      .map((id) => new ObjectId(id));

    const [employees, actors] = await Promise.all([
      employeeIds.length
        ? db
            .collection("users")
            .find(
              { _id: { $in: employeeIds } },
              { projection: { name: 1, employeeCode: 1 } }
            )
            .toArray()
        : [],

      actorIds.length
        ? db
            .collection("users")
            .find(
              { _id: { $in: actorIds } },
              { projection: { name: 1, role: 1 } }
            )
            .toArray()
        : [],
    ]);

    const employeeMap = new Map(
      employees.map((item) => [String(item._id), item])
    );

    const actorMap = new Map(
      actors.map((item) => [String(item._id), item])
    );

    return NextResponse.json({
      success: true,
      logs: logs.map((log) =>
        serializeLog(
          log,
          employeeMap.get(String(log.employeeId)),
          actorMap.get(String(log.performedBy))
        )
      ),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Attendance audit log error:", error);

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
            ? "Failed to load attendance audit logs."
            : error.message,
      },
      { status }
    );
  }
}
