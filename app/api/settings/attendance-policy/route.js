
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { auth } from "@/lib/auth";

const SETTINGS_ID = "attendance_policy";

const ALLOWED_ROLES = ["hr", "admin"];

const numericFields = [
  "gracePeriodMinutes",
  "officeRadiusMeters",
  "wfhRadiusMeters",
  "requiredWorkingMinutes",
];

const booleanFields = [
  "afterCutoffHalfDay",
  "lateArrivalApprovalRequired",
  "requireGpsForOffice",
  "requireGpsForWfh",
  "staticQrEnabled",
  "isCompOff",
];

const timeFields = [
  "defaultOfficeStartTime",
  "defaultOfficeEndTime",
  "latestCheckIn",
];

const validateTime = (value) =>
  typeof value === "string" &&
  /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export async function GET() {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!ALLOWED_ROLES.includes(session.user.role)) {
      return NextResponse.json(
        { success: false, message: "Access denied" },
        { status: 403 }
      );
    }

    const db = await connectDB();

    const settings = await db.collection("settings").findOne({
      _id: SETTINGS_ID,
    });

    if (!settings) {
      return NextResponse.json(
        {
          success: false,
          message: "Attendance settings not found",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      settings,
    });
  } catch (error) {
    console.error("GET attendance settings:", error);

    return NextResponse.json(
      { success: false, message: "Failed to load settings" },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!ALLOWED_ROLES.includes(session.user.role)) {
      return NextResponse.json(
        { success: false, message: "Access denied" },
        { status: 403 }
      );
    }

    const body = await request.json();

    const updates = {};

    // Validate numeric fields
    for (const field of numericFields) {
      if (body[field] === undefined) continue;

      const value = Number(body[field]);

      if (!Number.isFinite(value) || value < 0) {
        return NextResponse.json(
          { success: false, message: `Invalid ${field}` },
          { status: 400 }
        );
      }

      updates[field] = value;
    }

    // Validate boolean fields
    for (const field of booleanFields) {
      if (body[field] === undefined) continue;

      if (typeof body[field] !== "boolean") {
        return NextResponse.json(
          { success: false, message: `Invalid ${field}` },
          { status: 400 }
        );
      }

      updates[field] = body[field];
    }

    // Validate time fields
    for (const field of timeFields) {
      if (body[field] === undefined) continue;

      if (!validateTime(body[field])) {
        return NextResponse.json(
          { success: false, message: `Invalid ${field}` },
          { status: 400 }
        );
      }

      updates[field] = body[field];
    }

    // Validate GPS coordinates
    if (body.officeLatitude !== undefined) {
      const latitude = Number(body.officeLatitude);

      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
        return NextResponse.json(
          { success: false, message: "Invalid office latitude" },
          { status: 400 }
        );
      }

      updates.officeLatitude = latitude;
    }

    if (body.officeLongitude !== undefined) {
      const longitude = Number(body.officeLongitude);

      if (
        !Number.isFinite(longitude) ||
        longitude < -180 ||
        longitude > 180
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid office longitude" },
          { status: 400 }
        );
      }

      updates.officeLongitude = longitude;
    }

    if (!Object.keys(updates).length) {
      return NextResponse.json(
        { success: false, message: "No valid settings provided" },
        { status: 400 }
      );
    }

    const db = await connectDB();

    updates.updatedAt = new Date();

    await db.collection("settings").updateOne(
      { _id: SETTINGS_ID },
      {
        $set: updates,
      }
    );

    const settings = await db.collection("settings").findOne({
      _id: SETTINGS_ID,
    });

    return NextResponse.json({
      success: true,
      message: "Attendance settings updated successfully",
      settings,
    });
  } catch (error) {
    console.error("PUT attendance settings:", error);

    return NextResponse.json(
      { success: false, message: "Failed to update settings" },
      { status: 500 }
    );
  }
}
