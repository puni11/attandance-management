
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/permissions";


export async function DELETE(request, { params }) {
  try {
    const user = await requireAuth();
    const { id } = await params;

    if (
      !ObjectId.isValid(id) ||
      String(new ObjectId(id)) !== id
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid leave request ID." },
        { status: 400 }
      );
    }

    const db = await connectDB();

    const result = await db.collection("leave_requests").updateOne(
      {
        _id: new ObjectId(id),
        employeeId: user._id,
        status: "pending",
      },
      {
        $set: {
          status: "cancelled",
          cancelledAt: new Date(),
          updatedAt: new Date(),
        },
      }
    );

    if (!result.modifiedCount) {
      return NextResponse.json(
        {
          success: false,
          message: "Leave request not found or can no longer be cancelled.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Leave request cancelled successfully.",
    });
  } catch (error) {
    console.error("Leave cancellation error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error.message === "UNAUTHORIZED"
            ? "Authentication required."
            : "Unable to cancel leave request.",
      },
      { status: error.message === "UNAUTHORIZED" ? 401 : 500 }
    );
  }
}
