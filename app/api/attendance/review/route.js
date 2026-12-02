
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { requireRole } from "@/lib/permissions";
import { connectDB } from "@/lib/mongodb";
import { getIndiaDateTime } from "@/lib/attendance/helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isValidDateKey(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function getRecordStatus(record) {
  if (record.isHalfDay || record.status === "half_day") return "half_day";
  if (record.isLate || record.status === "late") return "late";
  return "present";
}

function serializeRecord(record, employee) {
  return {
    _id: String(record._id),
    employee: {
      _id: String(employee._id),
      name: employee.name || "",
      employeeCode: employee.employeeCode || "",
      email: employee.email || "",
      departmentId: employee.departmentId
        ? String(employee.departmentId)
        : null,
    },
    dateKey: record.dateKey,
    status: getRecordStatus(record),
    isLate: Boolean(record.isLate),
    isHalfDay: Boolean(record.isHalfDay),
    isSaturdayWfh: Boolean(record.isSaturdayWfh),
    mode: record.mode || record.attendanceType || "",
    checkIn: record.checkIn || null,
    checkOut: record.checkOut || null,
    workedMinutes: Number(record.workedMinutes || 0),
    requiredWorkingMinutes: record.requiredWorkingMinutes ?? null,
    breakMinutes: Number(record.breakMinutes || 0),
    lateReason: record.lateReason || "",
  };
}

export async function GET(request) {
  try {
    const user = await requireRole(["admin", "hr", "manager"]);
    const db = await connectDB();
    const { searchParams } = new URL(request.url);

    const date =
      searchParams.get("date") || getIndiaDateTime().dateKey;

    const type = searchParams.get("type") || "all";
    const departmentId = searchParams.get("departmentId") || "";
    const search = (searchParams.get("search") || "").trim();

    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(
      100,
      Math.max(1, Number(searchParams.get("limit") || 20))
    );

    if (!isValidDateKey(date)) {
      return NextResponse.json(
        { success: false, message: "Invalid date. Use YYYY-MM-DD." },
        { status: 400 }
      );
    }

    const allowedTypes = ["all", "late", "half_day", "incomplete"];

    if (!allowedTypes.includes(type)) {
      return NextResponse.json(
        { success: false, message: "Invalid attendance filter." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(page) || !Number.isInteger(limit)) {
      return NextResponse.json(
        { success: false, message: "Invalid pagination values." },
        { status: 400 }
      );
    }

    const employeeFilter = { status: "active" };

    if (user.role === "manager") {
      employeeFilter.reportingManagerId = user._id;
    }

    if (departmentId) {
      if (!ObjectId.isValid(departmentId)) {
        return NextResponse.json(
          { success: false, message: "Invalid department ID." },
          { status: 400 }
        );
      }

      employeeFilter.departmentId = new ObjectId(departmentId);
    }

    if (search) {
      employeeFilter.$or = [
        { name: { $regex: search, $options: "i" } },
        { employeeCode: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    const employees = await db
      .collection("users")
      .find(employeeFilter, {
        projection: {
          passwordHash: 0,
          resetPasswordToken: 0,
        },
      })
      .toArray();

    const employeeMap = new Map(
      employees.map((employee) => [String(employee._id), employee])
    );

    const employeeIds = employees.map((employee) => employee._id);

    if (!employeeIds.length) {
      return NextResponse.json({
        success: true,
        date,
        type,
        records: [],
        pagination: {
          page,
          limit,
          total: 0,
          totalPages: 0,
        },
        counts: {
          total: 0,
          late: 0,
          halfDay: 0,
          incomplete: 0,
        },
      });
    }

    const allRecords = await db
      .collection("attendance")
      .find({
        dateKey: date,
        employeeId: { $in: employeeIds },
      })
      .sort({ "checkIn.timestamp": -1 })
      .toArray();

    const counts = {
      total: allRecords.length,
      late: 0,
      halfDay: 0,
      incomplete: 0,
    };

    for (const record of allRecords) {
      if (record.isLate || record.status === "late") counts.late++;
      if (record.isHalfDay || record.status === "half_day") {
        counts.halfDay++;
      }
      if (!record.checkOut?.timestamp) counts.incomplete++;
    }

    let filteredRecords = allRecords;

    if (type === "late") {
      filteredRecords = allRecords.filter(
        (record) => record.isLate || record.status === "late"
      );
    } else if (type === "half_day") {
      filteredRecords = allRecords.filter(
        (record) => record.isHalfDay || record.status === "half_day"
      );
    } else if (type === "incomplete") {
      filteredRecords = allRecords.filter(
        (record) => !record.checkOut?.timestamp
      );
    }

    const total = filteredRecords.length;
    const totalPages = Math.ceil(total / limit);
    const startIndex = (page - 1) * limit;

    const records = filteredRecords
      .slice(startIndex, startIndex + limit)
      .map((record) => {
        const employee = employeeMap.get(String(record.employeeId));

        return employee
          ? serializeRecord(record, employee)
          : null;
      })
      .filter(Boolean);

    return NextResponse.json({
      success: true,
      date,
      type,
      records,
      counts,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    });
  } catch (error) {
    console.error("Attendance review API error:", error);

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
            ? "Failed to load attendance review."
            : error.message,
      },
      { status }
    );
  }
}
