
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import bcrypt from "bcryptjs";

import { connectDB } from "@/lib/mongodb";
import { requireRole } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";
import {
  updateEmployeeSchema,
} from "@/lib/validations/employee";

const MANAGE_ROLES = [ROLES.ADMIN, ROLES.HR];

function errorResponse(error) {
  console.error("Employee detail API error:", error);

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

function validId(id) {
  return ObjectId.isValid(id) && String(new ObjectId(id)) === id;
}

async function validateReferences(db, payload, employeeId) {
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

    if (payload.reportingManagerId === employeeId) {
      return "An employee cannot report to themselves.";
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

export async function GET(request, { params }) {
  try {
    await requireRole(MANAGE_ROLES);

    const { id } = await params;

    if (!validId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid employee ID." },
        { status: 400 }
      );
    }

    const db = await connectDB();

    const employee = await db.collection("users").aggregate([
      {
        $match: {
          _id: new ObjectId(id),
          role: { $in: [ROLES.EMPLOYEE, ROLES.MANAGER, ROLES.HR] },
        },
      },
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
          "reportingManager.passwordHash": 0,
        },
      },
    ]).next();

    if (!employee) {
      return NextResponse.json(
        { success: false, message: "Employee not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      employee,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request, { params }) {
  try {
    const currentUser = await requireRole(MANAGE_ROLES);
    const { id } = await params;

    if (!validId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid employee ID." },
        { status: 400 }
      );
    }

    const db = await connectDB();
    const users = db.collection("users");
    const employeeId = new ObjectId(id);

    const existingEmployee = await users.findOne({
      _id: employeeId,
      role: { $in: [ROLES.EMPLOYEE, ROLES.MANAGER, ROLES.HR] },
    });

    if (!existingEmployee) {
      return NextResponse.json(
        { success: false, message: "Employee not found." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const parsed = updateEmployeeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues
            .map((issue) => issue.message)
            .join(", "),
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const payload = parsed.data;

    if (currentUser.role === ROLES.HR) {
      if (
        existingEmployee.role === ROLES.HR ||
        payload.role === ROLES.HR
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "HR users cannot modify HR accounts or assign the HR role.",
          },
          { status: 403 }
        );
      }
    }

    const referenceError = await validateReferences(
      db,
      payload,
      id
    );

    if (referenceError) {
      return NextResponse.json(
        { success: false, message: referenceError },
        { status: 400 }
      );
    }

    const update = {
      updatedAt: new Date(),
    };

    const allowedFields = [
      "name",
      "email",
      "employeeCode",
      "role",
      "phone",
      "joiningDate",
      "workSchedule",
    ];

    for (const field of allowedFields) {
      if (payload[field] !== undefined) {
        update[field] = payload[field];
      }
    }

    if (payload.email !== undefined) {
      update.email = payload.email;
    }

    if (payload.employeeCode !== undefined) {
      update.employeeCode = payload.employeeCode;
    }

    if (payload.departmentId !== undefined) {
      update.departmentId = payload.departmentId
        ? new ObjectId(payload.departmentId)
        : null;
    }

    if (payload.reportingManagerId !== undefined) {
      update.reportingManagerId = payload.reportingManagerId
        ? new ObjectId(payload.reportingManagerId)
        : null;
    }

    if (payload.joiningDate !== undefined) {
      const joiningDate = new Date(
        `${payload.joiningDate}T00:00:00.000Z`
      );

      if (Number.isNaN(joiningDate.getTime())) {
        return NextResponse.json(
          { success: false, message: "Invalid joining date." },
          { status: 400 }
        );
      }

      update.joiningDate = joiningDate;
    }

    if (payload.password) {
      update.passwordHash = await bcrypt.hash(payload.password, 12);
      update.forcePasswordChange = true;
    }

    try {
      await users.updateOne(
        { _id: employeeId },
        { $set: update }
      );
    } catch (error) {
      if (error.code === 11000) {
        return NextResponse.json(
          {
            success: false,
            message: "Email or employee code is already in use.",
          },
          { status: 409 }
        );
      }

      throw error;
    }

    const updatedEmployee = await users.findOne(
      { _id: employeeId },
      { projection: { passwordHash: 0 } }
    );

    return NextResponse.json({
      success: true,
      message: "Employee updated successfully.",
      employee: updatedEmployee,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request, { params }) {
  try {
    await requireRole([ROLES.ADMIN]);

    const { id } = await params;

    if (!validId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid employee ID." },
        { status: 400 }
      );
    }

    const db = await connectDB();
    const users = db.collection("users");

    const employee = await users.findOne({
      _id: new ObjectId(id),
      role: { $in: [ROLES.EMPLOYEE, ROLES.MANAGER, ROLES.HR] },
    });

    if (!employee) {
      return NextResponse.json(
        { success: false, message: "Employee not found." },
        { status: 404 }
      );
    }

    if (employee.status === "inactive") {
      return NextResponse.json(
        { success: false, message: "Employee is already inactive." },
        { status: 400 }
      );
    }

    await users.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          status: "inactive",
          deactivatedAt: new Date(),
          updatedAt: new Date(),
        },
      }
    );

    return NextResponse.json({
      success: true,
      message: "Employee deactivated successfully.",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
