
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { connectDB } from "@/lib/mongodb";
import { requireRole } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";
import { DEFAULT_ATTENDANCE_POLICY } from "@/lib/attendance/policy";
import { attendancePolicySchema } from "@/lib/validations/attendance-policy";


const SETTINGS_ID = "attendance_policy";
const ALLOWED_ROLES = [ROLES.ADMIN, ROLES.HR];

function handleError(error) {
  console.error("Attendance policy API error:", error);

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

export async function GET() {
  try {
    await requireRole(ALLOWED_ROLES);

    const db = await connectDB();

    const document = await db.collection("settings").findOne({
      _id: SETTINGS_ID,
    });

    const policy = {
      ...DEFAULT_ATTENDANCE_POLICY,
      ...(document?.policy || {}),
    };

    return NextResponse.json({
      success: true,
      policy,
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request) {
  try {
    const currentUser = await requireRole(ALLOWED_ROLES);
    const db = await connectDB();

    const body = await request.json();

    const existing = await db.collection("settings").findOne({
      _id: SETTINGS_ID,
    });

    const currentPolicy = {
      ...DEFAULT_ATTENDANCE_POLICY,
      ...(existing?.policy || {}),
    };

    // Accept partial updates but validate the complete resulting policy.
    const parsed = attendancePolicySchema.safeParse({
      ...currentPolicy,
      ...body,
    });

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

    const now = new Date();

    await db.collection("settings").updateOne(
      { _id: SETTINGS_ID },
      {
        $set: {
          policy: parsed.data,
          updatedAt: now,
          updatedBy: new ObjectId(currentUser._id),
        },
        $setOnInsert: {
          createdAt: now,
        },
      },
      { upsert: true }
    );

    return NextResponse.json({
      success: true,
      message: "Attendance policy updated successfully.",
      policy: parsed.data,
    });
  } catch (error) {
    return handleError(error);
  }
}
