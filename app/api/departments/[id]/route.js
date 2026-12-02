
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { connectDB } from "@/lib/mongodb";
import { requireRole } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";



async function getId(context) {
  const params = await context.params;
  return params.id;
}

function handleError(error) {
  if (error.message === "UNAUTHORIZED") {
    return NextResponse.json(
      { success: false, message: "Authentication required" },
      { status: 401 }
    );
  }

  if (error.message === "FORBIDDEN") {
    return NextResponse.json(
      { success: false, message: "Permission denied" },
      { status: 403 }
    );
  }

  console.error("Department details error:", error);

  return NextResponse.json(
    { success: false, message: "Internal server error" },
    { status: 500 }
  );
}

// GET DEPARTMENT DETAILS
export async function GET(request, context) {
  try {
    await requireRole([ROLES.ADMIN, ROLES.HR]);

    const id = await getId(context);

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid department ID" },
        { status: 400 }
      );
    }

    const db = await connectDB();

    const departmentId = new ObjectId(id);

    const department = await db.collection("departments").findOne({
      _id: departmentId,
    });

    if (!department) {
      return NextResponse.json(
        { success: false, message: "Department not found" },
        { status: 404 }
      );
    }

    const employees = await db.collection("users")
      .find(
        { departmentId },
        {
          projection: {
            passwordHash: 0,
          },
        }
      )
      .sort({ name: 1 })
      .toArray();

    return NextResponse.json({
      success: true,

      department: {
        ...department,
        _id: department._id.toString(),
        departmentHeadId:
          department.departmentHeadId?.toString() || null,
      },

      employees: employees.map((employee) => ({
        _id: employee._id.toString(),
        name: employee.name,
        email: employee.email,
        employeeCode: employee.employeeCode,
        role: employee.role,
        status: employee.status,
      })),
    });

  } catch (error) {
    return handleError(error);
  }
}

// UPDATE DEPARTMENT
export async function PATCH(request, context) {
  try {
    const currentUser = await requireRole([
      ROLES.ADMIN,
      ROLES.HR,
    ]);

    const id = await getId(context);

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid department ID" },
        { status: 400 }
      );
    }

    const body = await request.json();

    const allowedFields = [
      "name",
      "code",
      "description",
      "departmentHeadId",
    ];

    const unknownFields = Object.keys(body).filter(
      (key) => !allowedFields.includes(key)
    );

    if (unknownFields.length) {
      return NextResponse.json(
        { success: false, message: "Unsupported update fields" },
        { status: 400 }
      );
    }

    if (!Object.keys(body).length) {
      return NextResponse.json(
        { success: false, message: "No changes supplied" },
        { status: 400 }
      );
    }

    const db = await connectDB();

    const departments = db.collection("departments");

    const departmentId = new ObjectId(id);

    const existing = await departments.findOne({
      _id: departmentId,
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Department not found" },
        { status: 404 }
      );
    }

    const update = {};

    if (body.name !== undefined) {
      if (
        typeof body.name !== "string" ||
        body.name.trim().length < 2 ||
        body.name.trim().length > 100
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid department name" },
          { status: 400 }
        );
      }

      update.name = body.name.trim();
    }

    if (body.code !== undefined) {
      if (
        typeof body.code !== "string" ||
        !/^[A-Z0-9_-]{2,15}$/i.test(body.code.trim())
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid department code" },
          { status: 400 }
        );
      }

      update.code = body.code.trim().toUpperCase();
    }

    if (body.description !== undefined) {
      if (
        typeof body.description !== "string" ||
        body.description.length > 500
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid description" },
          { status: 400 }
        );
      }

      update.description = body.description.trim();
    }

    if (body.departmentHeadId !== undefined) {
      if (body.departmentHeadId === null) {
        update.departmentHeadId = null;
      } else {
        if (!ObjectId.isValid(body.departmentHeadId)) {
          return NextResponse.json(
            { success: false, message: "Invalid department head ID" },
            { status: 400 }
          );
        }

        const manager = await db.collection("users").findOne({
          _id: new ObjectId(body.departmentHeadId),
          role: ROLES.MANAGER,
          status: "active",
        });

        if (!manager) {
          return NextResponse.json(
            { success: false, message: "Department head must be an active manager" },
            { status: 400 }
          );
        }

        update.departmentHeadId = manager._id;
      }
    }

    const name = update.name || existing.name;
    const code = update.code || existing.code;

    const duplicate = await departments.findOne({
      _id: { $ne: departmentId },
      $or: [
        { name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } },
        { code },
      ],
    });

    if (duplicate) {
      return NextResponse.json(
        { success: false, message: "Department name or code already exists" },
        { status: 409 }
      );
    }

    update.updatedAt = new Date();
    update.updatedBy = currentUser._id;

    await departments.updateOne(
      { _id: departmentId },
      { $set: update }
    );

    return NextResponse.json({
      success: true,
      message: "Department updated successfully",
    });

  } catch (error) {
    if (error.code === 11000) {
      return NextResponse.json(
        { success: false, message: "Department name or code already exists" },
        { status: 409 }
      );
    }

    return handleError(error);
  }
}

// DEACTIVATE DEPARTMENT
export async function DELETE(request, context) {
  try {
    const currentUser = await requireRole([ROLES.ADMIN]);

    const id = await getId(context);

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid department ID" },
        { status: 400 }
      );
    }

    const db = await connectDB();

    const departmentId = new ObjectId(id);

    const department = await db.collection("departments").findOne({
      _id: departmentId,
      status: "active",
    });

    if (!department) {
      return NextResponse.json(
        { success: false, message: "Active department not found" },
        { status: 404 }
      );
    }

    const employeeCount = await db.collection("users").countDocuments({
      departmentId,
      status: "active",
    });

    if (employeeCount > 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Reassign active employees before deactivating this department",
          employeeCount,
        },
        { status: 409 }
      );
    }

    await db.collection("departments").updateOne(
      { _id: departmentId },
      {
        $set: {
          status: "inactive",
          deactivatedAt: new Date(),
          deactivatedBy: currentUser._id,
          updatedAt: new Date(),
        },
      }
    );

    return NextResponse.json({
      success: true,
      message: "Department deactivated successfully",
    });

  } catch (error) {
    return handleError(error);
  }
}
