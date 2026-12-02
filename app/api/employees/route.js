
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import bcrypt from "bcryptjs";

import { connectDB } from "@/lib/mongodb";
import { requireRole } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";
import {
  createEmployeeSchema,
} from "@/lib/validations/employee";

const MANAGE_ROLES = [ROLES.ADMIN, ROLES.HR];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function validationError(error) {
  return error.issues?.map((issue) => issue.message).join(", ") ||
    "Invalid request data.";
}

function errorResponse(error) {
  console.error("Employee API error:", error);

  if (error.message === "UNAUTHORIZED") {
    return NextResponse.json(
      { success: false, message: "Authentication required." },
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
    { success: false, message: "Internal server error." },
    { status: 500 }
  );
}

async function validateReferences(db, payload) {
  if (payload.departmentId) {
    if (!ObjectId.isValid(payload.departmentId)) {
      return "Invalid department.";
    }

    const department = await db.collection("departments").findOne({
      _id: new ObjectId(payload.departmentId),
      status: "active",
    });

    if (!department) {
      return "Selected department is not active or does not exist.";
    }
  }

  if (payload.reportingManagerId) {
    if (!ObjectId.isValid(payload.reportingManagerId)) {
      return "Invalid reporting manager.";
    }

    const manager = await db.collection("users").findOne({
      _id: new ObjectId(payload.reportingManagerId),
      role: ROLES.MANAGER,
      status: "active",
    });

    if (!manager) {
      return "Selected reporting manager is not an active manager.";
    }
  }

  return null;
}

export async function GET(request) {
  try {
    await requireRole(MANAGE_ROLES);

    const db = await connectDB();
    const users = db.collection("users");

    const { searchParams } = new URL(request.url);

    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") || "1", 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(
        1,
        Number.parseInt(searchParams.get("limit") || "10", 10) || 10
      )
    );

    const search = searchParams.get("search")?.trim() || "";
    const role = searchParams.get("role") || "all";
    const status = searchParams.get("status") || "active";

    const filter = {
      role: { $in: [ROLES.EMPLOYEE, ROLES.MANAGER, ROLES.HR] },
    };

    if (role !== "all") {
      if (![ROLES.EMPLOYEE, ROLES.MANAGER, ROLES.HR].includes(role)) {
        return NextResponse.json(
          { success: false, message: "Invalid role filter." },
          { status: 400 }
        );
      }

      filter.role = role;
    }

    if (status !== "all") {
      if (!["active", "inactive"].includes(status)) {
        return NextResponse.json(
          { success: false, message: "Invalid status filter." },
          { status: 400 }
        );
      }

      filter.status = status;
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), "i");

      filter.$or = [
        { name: regex },
        { email: regex },
        { employeeCode: regex },
        { phone: regex },
      ];
    }

    const total = await users.countDocuments(filter);

    const employees = await users.aggregate([
      { $match: filter },
      { $sort: { createdAt: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },

      {
        $lookup: {
          from: "departments",
          localField: "departmentId",
          foreignField: "_id",
          as: "departmentData",
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "reportingManagerId",
          foreignField: "_id",
          as: "managerData",
        },
      },
      {
        $project: {
          passwordHash: 0,
          departmentData: {
            passwordHash: 0,
          },
          managerData: {
            passwordHash: 0,
          },
        },
      },
      {
        $addFields: {
          department: {
            $ifNull: [
              { $arrayElemAt: ["$departmentData", 0] },
              null,
            ],
          },
          reportingManager: {
            $ifNull: [
              { $arrayElemAt: ["$managerData", 0] },
              null,
            ],
          },
        },
      },
      {
        $project: {
          departmentData: 0,
          managerData: 0,
          "department.createdBy": 0,
          "department.updatedBy": 0,
          "reportingManager.passwordHash": 0,
        },
      },
    ]).toArray();

    return NextResponse.json({
      success: true,
      employees,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request) {
  try {
    const currentUser = await requireRole(MANAGE_ROLES);
    const db = await connectDB();

    const body = await request.json();
    const parsed = createEmployeeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: validationError(parsed.error),
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const payload = parsed.data;

    // HR can create employees and managers, but not HR accounts.
    if (
      currentUser.role === ROLES.HR &&
      payload.role === ROLES.HR
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "HR users cannot create HR accounts.",
        },
        { status: 403 }
      );
    }

    const referenceError = await validateReferences(db, payload);

    if (referenceError) {
      return NextResponse.json(
        { success: false, message: referenceError },
        { status: 400 }
      );
    }

    const users = db.collection("users");

    const duplicate = await users.findOne({
      $or: [
        { email: payload.email },
        { employeeCode: payload.employeeCode },
      ],
    });

    if (duplicate) {
      return NextResponse.json(
        {
          success: false,
          message:
            duplicate.email === payload.email
              ? "An account with this email already exists."
              : "This employee code is already in use.",
        },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(payload.password, 12);
    const now = new Date();

    const employee = {
      name: payload.name,
      email: payload.email,
      employeeCode: payload.employeeCode,
      passwordHash,
      phone: payload.phone || "",
      role: payload.role,
      status: "active",

      departmentId: payload.departmentId
        ? new ObjectId(payload.departmentId)
        : null,

      reportingManagerId: payload.reportingManagerId
        ? new ObjectId(payload.reportingManagerId)
        : null,

      joiningDate: new Date(`${payload.joiningDate}T00:00:00.000Z`),

      workSchedule: payload.workSchedule,

      leaveAllocation: {
        year: now.getFullYear(),
        total: 12,
        used: 0,
        balance: 12,
      },

      forcePasswordChange: true,
      createdAt: now,
      updatedAt: now,
      createdBy: new ObjectId(currentUser._id),
    };

    const result = await users.insertOne(employee);

    const { passwordHash: ignored, ...safeEmployee } = employee;

    return NextResponse.json(
      {
        success: true,
        message: "Employee created successfully.",
        employee: {
          ...safeEmployee,
          _id: result.insertedId,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error.code === 11000) {
      return NextResponse.json(
        {
          success: false,
          message: "Email or employee code already exists.",
        },
        { status: 409 }
      );
    }

    return errorResponse(error);
  }
}
