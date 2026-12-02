
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/permissions";
import { initializeAttendancePolicy } from "@/lib/attendance/initialize-policy";
export async function POST() {
  try {
    await requireRole(["admin"]);

    const policy = await initializeAttendancePolicy();

    return NextResponse.json({
      success: true,
      message: "Attendance policy initialized successfully.",
      policy,
    });
  } catch (error) {
    console.error("Attendance policy initialization:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error.message === "UNAUTHORIZED"
            ? "Please log in."
            : error.message === "FORBIDDEN"
              ? "Only administrators can initialize attendance policy."
              : "Unable to initialize attendance policy.",
      },
      {
        status:
          error.message === "UNAUTHORIZED"
            ? 401
            : error.message === "FORBIDDEN"
              ? 403
              : 500,
      }
    );
  }
}
