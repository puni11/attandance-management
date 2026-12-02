
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/permissions";
import { createHolidaySchema } from "@/lib/validations/holiday";



const MANAGEMENT_ROLES = ["admin", "hr"];

function handleError(error) {
  console.error("Holiday API error:", error);

  if (error.message === "UNAUTHORIZED") {
    return NextResponse.json(
      { success: false, message: "Please login to continue." },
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

function getDateKey(date) {
  return date;
}

// GET: List holidays
export async function GET(request) {
  try {
    const user = await requireAuth();

    const db = await connectDB();
    const { searchParams } = new URL(request.url);

    const yearParam = searchParams.get("year");
    const status = searchParams.get("status");

    const currentYear = new Date().getFullYear();
    const year = yearParam
      ? Number.parseInt(yearParam, 10)
      : currentYear;

    if (
      !Number.isInteger(year) ||
      year < 2000 ||
      year > 2100
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid year." },
        { status: 400 }
      );
    }

    const query = {
      dateKey: {
        $gte: `${year}-01-01`,
        $lte: `${year}-12-31`,
      },
    };

    // Employees can only see active holidays.
    if (user.role === "employee" || user.role === "manager") {
      query.status = "active";
    } else if (status && ["active", "inactive"].includes(status)) {
      query.status = status;
    }

    const holidays = await db
      .collection("holidays")
      .find(query)
      .sort({ dateKey: 1, name: 1 })
      .toArray();

    return NextResponse.json({
      success: true,
      holidays,
      count: holidays.length,
      year,
    });
  } catch (error) {
    return handleError(error);
  }
}

// POST: Create holiday (Admin/HR only)
export async function POST(request) {
  try {
    const user = await requireAuth();

    if (!MANAGEMENT_ROLES.includes(user.role)) {
      return NextResponse.json(
        {
          success: false,
          message: "Only Admin and HR can create holidays.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();

    const parsed = createHolidaySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid holiday details.",
          errors: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const db = await connectDB();

    const dateKey = getDateKey(data.date);

    const existing = await db.collection("holidays").findOne({
      dateKey,
    });

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          message: "A holiday already exists on this date.",
        },
        { status: 409 }
      );
    }

    const now = new Date();

    const holiday = {
      name: data.name,
      date: data.date,
      dateKey,
      description: data.description || "",
      type: data.type,
      status: data.status,
      createdBy: user._id,
      updatedBy: user._id,
      createdAt: now,
      updatedAt: now,
    };

    const result = await db
      .collection("holidays")
      .insertOne(holiday);

    return NextResponse.json(
      {
        success: true,
        message: "Holiday created successfully.",
        holiday: {
          ...holiday,
          _id: result.insertedId,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleError(error);
  }
}
