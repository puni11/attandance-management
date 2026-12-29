
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/permissions";
import {
  calculateLeaveDays,
  getOrCreateLeaveBalance,
} from "@/lib/leaves/helpers";
import { sendPushNotification } from "@/lib/push";

function handleError(error) {
  console.error("Leave approval API error:", error);

  if (error.message === "UNAUTHORIZED") {
    return NextResponse.json(
      { success: false, message: "Unauthorized. Please login." },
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
    {
      success: false,
      message: error.message || "Internal server error.",
    },
    { status: 500 }
  );
}

function validObjectId(id) {
  return ObjectId.isValid(id) && String(new ObjectId(id)) === String(id);
}
async function notifyEmployee(db, employee, action, leaveId, remarks = "") {
  try {
    const subscriptions = await db
      .collection("push_subscriptions")
      .find({
        userId: String(employee._id),
        active: true,
      })
      .toArray();

    if (!subscriptions.length) {
      console.log("No active push subscriptions for employee:", employee._id);
      return;
    }

    const isApproved = action === "approve";

    const payload = {
      title: isApproved
        ? "Leave Application Approved"
        : "Leave Application Rejected",

      body: isApproved
        ? `Your leave application from ${employee.name} has been approved.`
        : `Your leave application has been rejected. Reason: ${remarks}`,

      url: "/dashboard/leaves",
      tag: `leave-${leaveId}-${action}`,
    };

    const results = await Promise.allSettled(
      subscriptions.map(async (item) => {
        try {
          await sendPushNotification(item.subscription, payload);
          return { success: true };
        } catch (error) {
          if ([404, 410].includes(error.statusCode)) {
            await db.collection("push_subscriptions").updateOne(
              { _id: item._id },
              {
                $set: {
                  active: false,
                  updatedAt: new Date(),
                },
              }
            );
          }

          throw error;
        }
      })
    );

    const sent = results.filter(
      (result) => result.status === "fulfilled"
    ).length;

    console.log(
      `Leave ${action} notification: ${sent}/${subscriptions.length} sent`
    );

    results.forEach((result) => {
      if (result.status === "rejected") {
        console.error("Employee push notification failed:", result.reason);
      }
    });
  } catch (error) {
    console.error("Employee notification error:", error);
  }
}
// GET: Manager sees direct reports.
// Admin and HR see all employees.
export async function GET(request) {
  try {
    const user = await requireAuth();

    const allowedRoles = ["manager", "admin", "hr"];

    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        {
          success: false,
          message: "You are not allowed to view leave approvals.",
        },
        { status: 403 }
      );
    }

    const db = await connectDB();

    const { searchParams } = new URL(request.url);

    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") || "1", 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(
        1,
        Number.parseInt(searchParams.get("limit") || "100", 10) || 100
      )
    );

    const status = searchParams.get("status");

    const validStatuses = [
      "pending",
      "processing",
      "approved",
      "rejected",
      "cancelled",
    ];

    const pipeline = [
      {
        $lookup: {
          from: "users",
          localField: "employeeId",
          foreignField: "_id",
          as: "employee",
        },
      },
      {
        $unwind: {
          path: "$employee",
          preserveNullAndEmptyArrays: false,
        },
      },
    ];

    // Manager can only see their direct reports.
    if (user.role === "manager") {
      pipeline.push({
        $match: {
          "employee.reportingManagerId": user._id,
        },
      });
    }

    // Optional status filter.
    if (status && validStatuses.includes(status)) {
      pipeline.push({
        $match: {
          status,
        },
      });
    }

    // Exclude password hash from employee information.
    pipeline.push(
      {
        $unset: "employee.passwordHash",
      },
      {
        $sort: {
          createdAt: -1,
        },
      },
      {
        $skip: (page - 1) * limit,
      },
      {
        $limit: limit,
      }
    );

    const leaves = await db
      .collection("leave_requests")
      .aggregate(pipeline)
      .toArray();

    // Count all matching records for pagination.
    const countPipeline = pipeline.slice(
      0,
      pipeline.findIndex((stage) => stage.$unset)
    );

    if (status && validStatuses.includes(status)) {
      // Status filter is already included in countPipeline.
    }

    const countResult = await db
      .collection("leave_requests")
      .aggregate([
        ...countPipeline,
        {
          $count: "total",
        },
      ])
      .toArray();

    const total = countResult[0]?.total || 0;

    return NextResponse.json({
      success: true,
      approvals: leaves,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

// PATCH: Only reporting managers can approve/reject.
export async function PATCH(request) {
  let claimedLeaveId = null;
  let balanceDebited = false;
  let balanceId = null;
  let debitedDays = 0;

  try {
    const user = await requireAuth();
  
    if (user.role !== "manager" && user.role !== "admin") {
      return NextResponse.json(
        {
          success: false,
          message: "Only managers can approve or reject leave requests.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();

    const {
      leaveId,
      action,
      remarks = "",
    } = body;

    if (!leaveId || !validObjectId(leaveId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid leave request ID.",
        },
        { status: 400 }
      );
    }

    if (!["approve", "reject"].includes(action)) {
      return NextResponse.json(
        {
          success: false,
          message: "Action must be approve or reject.",
        },
        { status: 400 }
      );
    }

    if (
      typeof remarks !== "string" ||
      remarks.length > 1000
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Remarks cannot exceed 1000 characters.",
        },
        { status: 400 }
      );
    }

    if (action === "reject" && !remarks.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: "Please provide a reason for rejection.",
        },
        { status: 400 }
      );
    }

    const db = await connectDB();

    const leaveObjectId = new ObjectId(leaveId);

    const leave = await db
      .collection("leave_requests")
      .findOne({
        _id: leaveObjectId,
        status: "pending",
      });

    if (!leave) {
      return NextResponse.json(
        {
          success: false,
          message: "Leave request not found or already processed.",
        },
        { status: 404 }
      );
    }
    // Verify employee and reporting relationship.
    const employee = await db.collection("users").findOne({
      _id: leave.employeeId,
    });
console.log(employee)
    if (!employee) {
      return NextResponse.json(
        {
          success: false,
          message: "Employee not found or inactive.",
        },
        { status: 404 }
      );
    }

    if (
      !employee.reportingManagerId ||
      !employee.reportingManagerId.equals(user._id)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "You can only process leave requests from your direct reports.",
        },
        { status: 403 }
      );
    }

    const now = new Date();

    // Claim the request to prevent concurrent processing.
    const claim = await db.collection("leave_requests").updateOne(
      {
        _id: leaveObjectId,
        status: "pending",
        employeeId: employee._id,
      },
      {
        $set: {
          status: "processing",
          updatedAt: now,
        },
      }
    );

    if (claim.modifiedCount !== 1) {
      return NextResponse.json(
        {
          success: false,
          message: "This leave request is already being processed.",
        },
        { status: 409 }
      );
    }

    claimedLeaveId = leaveObjectId;

    // Reject: no balance deduction.
    if (action === "reject") {
      const rejected = await db.collection("leave_requests").updateOne(
        {
          _id: leaveObjectId,
          status: "processing",
        },
        {
          $set: {
            status: "rejected",
            managerRemarks: remarks.trim(),
            reviewedBy: user._id,
            reviewedAt: now,
            updatedAt: now,
          },
        }
      );

      if (rejected.modifiedCount !== 1) {
        throw new Error("Unable to finalize leave rejection.");
      }

      claimedLeaveId = null;
await notifyEmployee(
  db,
  employee,
  "reject",
  leaveObjectId.toString(),
  remarks.trim()
);
      return NextResponse.json({
        success: true,
        message: "Leave request rejected successfully.",
      });
    }

    // Approval: recalculate leave days using current holiday/work schedule.
    const startYear = Number(leave.startDate.slice(0, 4));
    const endYear = Number(leave.endDate.slice(0, 4));

    if (startYear !== endYear) {
      throw new Error("Leave request cannot span multiple calendar years.");
    }

    const days = await calculateLeaveDays(
      db,
      employee,
      leave.startDate,
      leave.endDate,
      leave.duration
    );

    if (!days || days <= 0) {
      throw new Error("No applicable working days found for this leave.");
    }

    const balance = await getOrCreateLeaveBalance(
      db,
      employee,
      startYear
    );

    if (!balance || !balance._id) {
      throw new Error("Unable to find employee leave balance.");
    }

    // Atomic balance deduction.
    const deduction = await db.collection("leave_balances").updateOne(
      {
        _id: balance._id,
        balance: { $gte: days },
      },
      {
        $inc: {
          used: days,
          balance: -days,
        },
        $set: {
          updatedAt: now,
        },
      }
    );

    if (deduction.modifiedCount !== 1) {
      throw new Error("Insufficient leave balance.");
    }

    balanceDebited = true;
    balanceId = balance._id;
    debitedDays = days;

    // Finalize approval.
    const approved = await db.collection("leave_requests").updateOne(
      {
        _id: leaveObjectId,
        status: "processing",
      },
      {
        $set: {
          status: "approved",
          days,
          managerRemarks: remarks.trim(),
          reviewedBy: user._id,
          reviewedAt: now,
          updatedAt: now,
        },
      }
    );

    if (approved.modifiedCount !== 1) {
      throw new Error("Unable to finalize leave approval.");
    }

    claimedLeaveId = null;
    balanceDebited = false;

    const updatedBalance = await db.collection("leave_balances").findOne({
      _id: balanceId,
    });
await notifyEmployee(
  db,
  employee,
  "approve",
  leaveObjectId.toString()
);
    return NextResponse.json({
      success: true,
      message: "Leave request approved successfully.",
      balance: updatedBalance
        ? {
            total: updatedBalance.total,
            used: updatedBalance.used,
            balance: updatedBalance.balance,
          }
        : null,
    });
  } catch (error) {
    // Compensate if balance was deducted but approval failed.
    if (balanceDebited && balanceId) {
      try {
        await (await connectDB())
          .collection("leave_balances")
          .updateOne(
            { _id: balanceId },
            {
              $inc: {
                used: -debitedDays,
                balance: debitedDays,
              },
              $set: {
                updatedAt: new Date(),
              },
            }
          );
      } catch (refundError) {
        console.error("Leave balance refund failed:", refundError);
      }
    }

    // Release the processing claim.
    if (claimedLeaveId) {
      try {
        await (await connectDB())
          .collection("leave_requests")
          .updateOne(
            {
              _id: claimedLeaveId,
              status: "processing",
            },
            {
              $set: {
                status: "pending",
                updatedAt: new Date(),
              },
            }
          );
      } catch (resetError) {
        console.error("Leave request reset failed:", resetError);
      }
    }

    return handleError(error);
  }
}
