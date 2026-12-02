
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { connectDB } from "@/lib/mongodb";
import { requireRole } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";

import {
  generateQrToken,
  hashQrToken,
} from "@/lib/attendance/qr";


const SETTINGS_ID = "attendance_qr";

function handleError(error) {
  console.error("Attendance QR API error:", error);

  if (error.message === "UNAUTHORIZED") {
    return NextResponse.json(
      { success: false, message: "Authentication required." },
      { status: 401 }
    );
  }

  if (error.message === "FORBIDDEN") {
    return NextResponse.json(
      { success: false, message: "Admin permission required." },
      { status: 403 }
    );
  }

  return NextResponse.json(
    { success: false, message: "Internal server error." },
    { status: 500 }
  );
}

// Admin: get QR status without exposing the secret token.
export async function GET() {
  try {
    await requireRole([ROLES.ADMIN]);

    const db = await connectDB();

    const qr = await db.collection("settings").findOne({
      _id: SETTINGS_ID,
    });

    return NextResponse.json({
      success: true,
      qr: {
        configured: Boolean(qr?.tokenHash),
        active: Boolean(qr?.active),
        createdAt: qr?.createdAt || null,
        updatedAt: qr?.updatedAt || null,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

// Admin: generate or rotate static QR.
export async function POST() {
  try {
    const admin = await requireRole([ROLES.ADMIN]);

    const db = await connectDB();

    const token = generateQrToken();
    const tokenHash = hashQrToken(token);
    const now = new Date();

    await db.collection("settings").updateOne(
      { _id: SETTINGS_ID },
      {
        $set: {
          tokenHash,
          active: true,
          createdAt: now,
          updatedAt: now,
          updatedBy: new ObjectId(admin._id),
        },
      },
      { upsert: true }
    );

    // This is the only response that contains the raw token.
    // Do not store it in MongoDB or write it to server logs.
    return NextResponse.json({
      success: true,
      message: "Office QR code generated successfully.",
      qr: {
        token,
        createdAt: now,
        active: true,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

// Admin: deactivate the current office QR.
export async function DELETE() {
  try {
    const admin = await requireRole([ROLES.ADMIN]);

    const db = await connectDB();

    const result = await db.collection("settings").updateOne(
      { _id: SETTINGS_ID },
      {
        $set: {
          active: false,
          updatedAt: new Date(),
          updatedBy: new ObjectId(admin._id),
        },
      }
    );

    if (!result.matchedCount) {
      return NextResponse.json(
        {
          success: false,
          message: "No office QR code has been generated yet.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Office QR code deactivated.",
    });
  } catch (error) {
    return handleError(error);
  }
}
