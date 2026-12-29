
import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";

import { createLeaveSchema } from "@/lib/validations/leave";

import {
  calculateLeaveDays,
  getOrCreateLeaveBalance,
} from "@/lib/leaves/helpers";
import { sendPushNotification } from "@/lib/push";


function handleError(error) {
  console.error("Leave API error:", error);

  if (error.message === "UNAUTHORIZED") {
    return NextResponse.json(
      {
        success: false,
        message: "Authentication required.",
      },
      { status: 401 }
    );
  }

  if (error.message === "FORBIDDEN") {
    return NextResponse.json(
      {
        success: false,
        message: "You do not have permission.",
      },
      { status: 403 }
    );
  }

  return NextResponse.json(
    {
      success: false,
      message: "Internal server error.",
    },
    { status: 500 }
  );
}

// GET: Get logged-in employee's leave history.
export async function GET(request) {
  try {
    const user = await requireAuth();

    const db = await connectDB();
    const { searchParams } = new URL(request.url);

    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") || "1", 10) || 1
    );

    const limit = Math.min(
      50,
      Math.max(
        1,
        Number.parseInt(searchParams.get("limit") || "10", 10) || 10
      )
    );

    const status = searchParams.get("status");

    const filter = {
      employeeId: user._id,
    };

    if (status) {
      const allowedStatuses = [
        "pending",
        "processing",
        "approved",
        "rejected",
        "cancelled",
      ];

      if (!allowedStatuses.includes(status)) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid leave status filter.",
          },
          { status: 400 }
        );
      }

      filter.status = status;
    }

    const collection = db.collection("leave_requests");

    const total = await collection.countDocuments(filter);

    const leaves = await collection
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray();

    return NextResponse.json({
      success: true,
      leaves,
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

// POST: Apply for leave.
export async function POST(request) {
  try {
    const user = await requireAuth();

    const allowedRoles = [
      ROLES.EMPLOYEE,
      ROLES.MANAGER,
      ROLES.HR,
      ROLES.ADMIN,
    ];

    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        {
          success: false,
          message: "Your account cannot apply for leave.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();

    const parsed = createLeaveSchema.safeParse(body);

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

    const data = parsed.data;

    // Ensure leave is within one calendar year.
    const startYear = Number(data.startDate.slice(0, 4));
    const endYear = Number(data.endDate.slice(0, 4));

    if (startYear !== endYear) {
      return NextResponse.json(
        {
          success: false,
          message: "A leave application must be within one calendar year.",
        },
        { status: 400 }
      );
    }

    // Use Indian local date.
    const today = new Date().toLocaleDateString("en-CA", {
      timeZone: "Asia/Kolkata",
    });

    if (data.startDate < today) {
      return NextResponse.json(
        {
          success: false,
          message: "Past dates cannot be requested.",
        },
        { status: 400 }
      );
    }

    const db = await connectDB();

    // Verify active employee.
    const employee = await db.collection("users").findOne({
      _id: user._id,
      status: "active",
    });

    if (!employee) {
      return NextResponse.json(
        {
          success: false,
          message: "Active employee account not found.",
        },
        { status: 404 }
      );
    }

    // Calculate actual working leave days.
    // Sundays and holidays are excluded.
    // Saturday is counted only for employees enabled for Saturday WFH.
    const days = await calculateLeaveDays(
      db,
      employee,
      data.startDate,
      data.endDate,
      data.duration
    );

    if (days <= 0) {
      return NextResponse.json(
        {
          success: false,
          message: "The selected dates contain no working days.",
        },
        { status: 400 }
      );
    }

    // Get balance for the requested calendar year.
    const leaveYear = startYear;

    const balance = await getOrCreateLeaveBalance(
      db,
      employee,
      leaveYear
    );

    if (days > balance.balance) {
      return NextResponse.json(
        {
          success: false,
          message: `Insufficient leave balance. Available: ${balance.balance} days.`,
          balance: balance.balance,
          requested: days,
        },
        { status: 400 }
      );
    }

    // Prevent overlapping pending, processing, and approved requests.
    const overlapping = await db.collection("leave_requests").findOne({
      employeeId: user._id,

      status: {
        $in: ["pending", "approved", "processing"],
      },

      startDate: {
        $lte: data.endDate,
      },

      endDate: {
        $gte: data.startDate,
      },
    });

    if (overlapping) {
      return NextResponse.json(
        {
          success: false,
          message:
            "You already have a pending or approved leave request for these dates.",
        },
        { status: 409 }
      );
    }

    const now = new Date();

    const leave = {
      employeeId: user._id,

      employeeName: employee.name,
      employeeCode: employee.employeeCode || "",

      departmentId: employee.departmentId || null,
      reportingManagerId: employee.reportingManagerId || null,

      leaveYear,

      startDate: data.startDate,
      endDate: data.endDate,

      duration: data.duration,

      halfDayPeriod:
        data.duration === "half_day"
          ? data.halfDayPeriod
          : null,

      days,

      reason: data.reason,

      status: "pending",

      managerRemarks: "",
      reviewedBy: null,
      reviewedAt: null,

      createdAt: now,
      updatedAt: now,
    };

    const result = await db.collection("leave_requests").insertOne(leave);

// Notify reporting manager about new leave application.
try {
  if (employee.reportingManagerId) {
    const managerId = employee.reportingManagerId.toString();

    const subscriptions = await db
      .collection("push_subscriptions")
      .find({
        userId: managerId,
        active: true,
      })
      .toArray();

    const payload = {
      title: "New Leave Application",
      body: `${employee.name} (${employee.employeeCode || ""}) has applied for leave from ${data.startDate} to ${data.endDate}.`,
      url: "/dashboard/leaves",
      tag: `leave-${result.insertedId}`,
    };

    await Promise.allSettled(
      subscriptions.map(async (item) => {
        try {
          await sendPushNotification(item.subscription, payload);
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
  }
} catch (notificationError) {
  console.error(
    "Manager leave notification failed:",
    notificationError
  );
}

    return NextResponse.json(
      {
        success: true,
        message: "Leave application submitted successfully.",

        leave: {
          ...leave,
          _id: result.insertedId,
        },

        balance: {
          total: balance.total,
          used: balance.used,
          available: balance.balance,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleError(error);
  }
}
