import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { connectDB } from "@/lib/mongodb";
import { requireRole } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_ROLES = [
  ROLES.EMPLOYEE,
  ROLES.MANAGER,
  ROLES.HR,
  ROLES.ADMIN,
];

function getTodayDateKey() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// Unique, valid ObjectIds from a list of ids (strings or ObjectIds)
function toObjectIds(ids) {
  return [...new Set(ids.map((id) => id?.toString()).filter(Boolean))]
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));
}

function getAttendanceStatus(record) {
  if (!record) {
    return {
      status: "not_checked_in",
      label: "Not checked in",
      checkIn: null,
      checkOut: null,
      attendanceType: null,
    };
  }

  const checkIn = record.checkIn?.time || null;
  const checkOut = record.checkOut?.time || null;

  if (checkOut) {
    return {
      status: "checked_out",
      label: "Checked out",
      checkIn,
      checkOut,
      attendanceType: record.attendanceType || null,
    };
  }

  if (checkIn) {
    return {
      status: "checked_in",
      label: "Checked in",
      checkIn,
      checkOut: null,
      attendanceType: record.attendanceType || null,
    };
  }

  return {
    status: "not_checked_in",
    label: "Not checked in",
    checkIn: null,
    checkOut: null,
    attendanceType: record.attendanceType || null,
  };
}

export async function GET() {
  try {
    const currentUser = await requireRole(ALLOWED_ROLES);

    const isPrivileged = [
      ROLES.HR,
      ROLES.ADMIN,
    ].includes(currentUser.role);

    const db = await connectDB();
    const dateKey = getTodayDateKey();

    // Fetch active employees
    const users = await db.collection("users")
      .find(
        {
          status: {
            $nin: ["inactive", "terminated", "deleted"],
          },
        },
        {
          projection: {
            passwordHash: 0,
            forcePasswordChange: 0,
            createdBy: 0,
          },
        }
      )
      .sort({ name: 1 })
      .toArray();

    // Fetch department names
    const departmentIds = toObjectIds(users.map((user) => user.departmentId));

    const departments = departmentIds.length
      ? await db.collection("departments")
          .find({ _id: { $in: departmentIds } })
          .project({ name: 1, code: 1 })
          .toArray()
      : [];

    const departmentMap = new Map(
      departments.map((department) => [
        department._id.toString(),
        department,
      ])
    );

    // Fetch manager names (queried separately so inactive managers are found too)
    const managerIds = toObjectIds(users.map((user) => user.reportingManagerId));

    const managers = managerIds.length
      ? await db.collection("users")
          .find({ _id: { $in: managerIds } })
          .project({ name: 1 })
          .toArray()
      : [];

    const managerMap = new Map(
      managers.map((manager) => [manager._id.toString(), manager.name])
    );

    // Fetch today's attendance
    const employeeIds = users.map((user) => user._id);

    const attendanceRecords = employeeIds.length
      ? await db.collection("attendance")
          .find({
            dateKey,
            employeeId: {
              $in: employeeIds.flatMap((id) => [
                id,
                id.toString(),
              ]),
            },
          })
          .toArray()
      : [];

    const attendanceMap = new Map();

    for (const record of attendanceRecords) {
      attendanceMap.set(
        String(record.employeeId),
        record
      );
    }

    // Build employee directory
    const employees = users.map((user) => {
      const attendance = attendanceMap.get(
        user._id.toString()
      );

      const department = user.departmentId
        ? departmentMap.get(user.departmentId.toString())
        : null;

      const employee = {
        _id: user._id.toString(),
        name: user.name || "",
        employeeCode: user.employeeCode || "",
        email: user.email || "",
        role: user.role || "",

        departmentId: user.departmentId?.toString() || null,
        departmentName: department?.name || "",
        departmentCode: department?.code || "",

        managerName:
          managerMap.get(user.reportingManagerId?.toString()) || "",

        avatarUrl: user.avatarUrl || "",
        bio: user.bio || "",
        teamsChatUrl: user.teamsChatUrl || "",

        attendance: getAttendanceStatus(attendance),
      };

      if (isPrivileged) {
        employee.phone = user.phone || "";
        employee.personalEmail = user.personalEmail || "";
        employee.dateOfBirth = user.dateOfBirth || "";
        employee.gender = user.gender || "";
        employee.address = user.address || "";
        employee.reportingManagerId =
          user.reportingManagerId?.toString() || null;
        employee.joiningDate = user.joiningDate || "";
      }

      return employee;
    });

    const summary = {
      total: employees.length,
      checkedIn: employees.filter(
        (employee) =>
          employee.attendance.status === "checked_in"
      ).length,
      checkedOut: employees.filter(
        (employee) =>
          employee.attendance.status === "checked_out"
      ).length,
      notCheckedIn: employees.filter(
        (employee) =>
          employee.attendance.status === "not_checked_in"
      ).length,
    };

    return NextResponse.json({
      success: true,
      dateKey,
      isPrivileged,
      summary,
      employees,
    });
  } catch (error) {
    console.error("Employee directory API error:", error);

    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Please log in." },
        { status: 401 }
      );
    }

    if (error.message === "FORBIDDEN") {
      return NextResponse.json(
        { success: false, message: "You do not have permission." },
        { status: 403 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load employee directory.",
      },
      { status: 500 }
    );
  }
}