
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { connectDB } from "@/lib/mongodb";
import { requireRole } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";


function response(message, status = 400) {
  return NextResponse.json(
    { success: false, message },
    { status }
  );
}


export async function PATCH(request, { params }) {
  try {
    const reviewer = await requireRole([
      ROLES.MANAGER,
      ROLES.ADMIN,
    ]);

    const { id } = await params;

    if (!ObjectId.isValid(id)) {
      return response("Invalid approval request ID.");
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return response("Invalid request body.");
    }

    const { action, remarks = "" } = body || {};

    if (!["approve", "reject"].includes(action)) {
      return response("Action must be approve or reject.");
    }

    if (
      typeof remarks !== "string" ||
      remarks.length > 500
    ) {
      return response("Remarks cannot exceed 500 characters.");
    }

    const db = await connectDB();

    const approvalId = new ObjectId(id);
    const reviewerId = new ObjectId(reviewer._id);

    const filter = {
      _id: approvalId,
      status: "pending",
    };

    // Managers can review only their direct reports.
    if (reviewer.role === ROLES.MANAGER) {
      filter.reportingManagerId = reviewerId;
    }

    const approval = await db
      .collection("attendance_late_approvals")
      .findOne(filter);

    if (!approval) {
      return response(
        "Request not found or you cannot review this request.",
        404
      );
    }

    const employee = await db.collection("users").findOne({
      _id: approval.employeeId,
      status: "active",
    });

    if (!employee) {
      return response("Employee account not found.", 404);
    }

    // Recheck direct reporting relationship for managers.
    if (
      reviewer.role === ROLES.MANAGER &&
      employee.reportingManagerId?.toString() !== reviewerId.toString()
    ) {
      return response(
        "This employee is no longer assigned to you.",
        403
      );
    }

    // Approval must happen before attendance is recorded.
    const attendance = await db.collection("attendance").findOne({
      employeeId: approval.employeeId,
      dateKey: approval.dateKey,
    });

    if (attendance) {
      return response(
        "Attendance has already been recorded. This request can no longer be reviewed.",
        409
      );
    }

    const now = new Date();

    const newStatus =
      action === "approve" ? "approved" : "rejected";

    const result = await db
      .collection("attendance_late_approvals")
      .updateOne(
        {
          ...filter,
          status: "pending",
        },
        {
          $set: {
            status: newStatus,
            reviewedBy: reviewerId,
            reviewerRole: reviewer.role,
            reviewedAt: now,
            remarks: remarks.trim() || null,
            updatedAt: now,
          },
        }
      );

    if (result.modifiedCount !== 1) {
      return response(
        "This request has already been reviewed.",
        409
      );
    }

    return NextResponse.json({
      success: true,
      message:
        action === "approve"
          ? "Late-arrival request approved."
          : "Late-arrival request rejected.",
      approval: {
        id,
        status: newStatus,
        reviewedAt: now,
      },
    });
  } catch (error) {
    console.error("Late approval review error:", error);

    if (error.message === "UNAUTHORIZED") {
      return response("Please log in.", 401);
    }

    if (error.message === "FORBIDDEN") {
      return response(
        "You do not have permission to review requests.",
        403
      );
    }

    return response("Unable to review request.", 500);
  }
}

