
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { connectDB } from "@/lib/mongodb";
import { requireRole } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";
import { departmentSchema } from "@/lib/validations/department";



function errorResponse(error) {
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

  console.error("Department API error:", error);

  return NextResponse.json(
    { success: false, message: "Internal server error" },
    { status: 500 }
  );
}

async function validateDepartmentHead(db, headId) {
  if (!headId) return null;

  if (!ObjectId.isValid(headId)) {
    throw new Error("INVALID_HEAD_ID");
  }

  const manager = await db.collection("users").findOne({
    _id: new ObjectId(headId),
    role: "manager",
    status: "active",
  });

  if (!manager) {
    throw new Error("INVALID_DEPARTMENT_HEAD");
  }

  return manager._id;
}

// GET DEPARTMENTS
export async function GET(request) {
  try {
    await requireRole([ROLES.ADMIN, ROLES.HR]);

    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status") || "active";

    const db = await connectDB();

    const query = {};

    if (status !== "all") {
      query.status = status;
    }

    if (search) {
      const escaped = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      query.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { code: { $regex: escaped, $options: "i" } },
      ];
    }

    const departments = await db.collection("departments")
      .aggregate([
        { $match: query },

        {
          $lookup: {
            from: "users",
            localField: "departmentHeadId",
            foreignField: "_id",
            as: "head",
          },
        },

        {
          $lookup: {
            from: "users",
            let: { departmentId: "$_id" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $eq: ["$departmentId", "$$departmentId"],
                  },
                  status: "active",
                },
              },
              { $count: "total" },
            ],
            as: "employeeCount",
          },
        },

        {
          $project: {
            name: 1,
            code: 1,
            description: 1,
            status: 1,
            departmentHeadId: 1,
            createdAt: 1,

            departmentHead: {
              $let: {
                vars: { head: { $arrayElemAt: ["$head", 0] } },
                in: {
                  name: "$$head.name",
                  email: "$$head.email",
                },
              },
            },

            employeeCount: {
              $ifNull: [
                { $arrayElemAt: ["$employeeCount.total", 0] },
                0,
              ],
            },
          },
        },

        { $sort: { name: 1 } },
      ])
      .toArray();

    return NextResponse.json({
      success: true,
      departments: departments.map((department) => ({
        ...department,
        _id: department._id.toString(),
        departmentHeadId:
          department.departmentHeadId?.toString() || null,
      })),
    });

  } catch (error) {
    return errorResponse(error);
  }
}

// CREATE DEPARTMENT
export async function POST(request) {
  try {
    const currentUser = await requireRole([
      ROLES.ADMIN,
      ROLES.HR,
    ]);

    const body = await request.json();

    const validation = departmentSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid department data",
          errors: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = validation.data;

    const db = await connectDB();
    const departments = db.collection("departments");

    const name = data.name.trim();
    const code = data.code.trim().toUpperCase();

    const duplicate = await departments.findOne({
      $or: [
        { name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } },
        { code },
      ],
    });

    if (duplicate) {
      return NextResponse.json(
        {
          success: false,
          message: "Department name or code already exists",
        },
        { status: 409 }
      );
    }

    let departmentHeadId;

    try {
      departmentHeadId = await validateDepartmentHead(
        db,
        data.departmentHeadId
      );
    } catch (error) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 400 }
      );
    }

    const now = new Date();

    const department = {
      name,
      code,
      description: data.description || "",
      departmentHeadId,
      status: "active",
      createdBy: currentUser._id,
      createdAt: now,
      updatedAt: now,
    };

    const result = await departments.insertOne(department);

    return NextResponse.json(
      {
        success: true,
        message: "Department created successfully",
        department: {
          _id: result.insertedId.toString(),
          name,
          code,
          status: "active",
        },
      },
      { status: 201 }
    );

  } catch (error) {
    if (error.code === 11000) {
      return NextResponse.json(
        { success: false, message: "Department already exists" },
        { status: 409 }
      );
    }

    return errorResponse(error);
  }
}
