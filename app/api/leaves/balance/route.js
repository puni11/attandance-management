
import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/permissions";
import { getOrCreateLeaveBalance, serializeLeaveBalance } from "@/lib/leaves/helpers";


export async function GET() {
  try {
    const user = await requireAuth();
    const db = await connectDB();

    const employee = await db.collection("users").findOne({
      _id: user._id,
      status: "active",
    });

    if (!employee) {
      return NextResponse.json(
        { success: false, message: "Employee account not found." },
        { status: 404 }
      );
    }

    const balance = await getOrCreateLeaveBalance(db, employee);

    return NextResponse.json({
      success: true,
      balance: serializeLeaveBalance(balance),
    });
  } catch (error) {
    console.error("Leave balance error:", error);

    const status = error.message === "UNAUTHORIZED" ? 401 : 500;

    return NextResponse.json(
      {
        success: false,
        message:
          status === 401
            ? "Authentication required."
            : "Unable to load leave balance.",
      },
      { status }
    );
  }
}
