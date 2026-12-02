
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/permissions";
import { updateHolidaySchema } from "@/lib/validations/holiday";

const MANAGEMENT_ROLES = ["admin", "hr"];

function handleError(error) {
  console.error("Holiday detail API error:", error);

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

function isValidId(id) {
  return ObjectId.isValid(id) && String(new ObjectId(id)) === id;
}

async function getHolidayId(context) {
  const params = await context.params;
  return params.id;
}

// GET: Single holiday
export async function GET(request, context) {
  try {
    const user = await requireAuth();

    const id = await getHolidayId(context);

    if (!isValidId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid holiday ID." },
        { status: 400 }
      );
    }

    const db = await connectDB();

    const query = {
      _id: new ObjectId(id),
    };

    if (!MANAGEMENT_ROLES.includes(user.role)) {
      query.status = "active";
    }

    const holiday = await db
      .collection("holidays")
      .findOne(query);

    if (!holiday) {
      return NextResponse.json(
        { success: false, message: "Holiday not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      holiday,
    });
  } catch (error) {
    return handleError(error);
  }
}

// PATCH: Update holiday (Admin/HR only)
export async function PATCH(request, context) {
  try {
    const user = await requireAuth();

    if (!MANAGEMENT_ROLES.includes(user.role)) {
      return NextResponse.json(
        {
          success: false,
          message: "Only Admin and HR can update holidays.",
        },
        { status: 403 }
      );
    }

    const id = await getHolidayId(context);

    if (!isValidId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid holiday ID." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = updateHolidaySchema.safeParse(body);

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

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { success: false, message: "No update fields provided." },
        { status: 400 }
      );
    }

    const db = await connectDB();
    const holidayId = new ObjectId(id);

    const existing = await db.collection("holidays").findOne({
      _id: holidayId,
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Holiday not found." },
        { status: 404 }
      );
    }

    const newDateKey = data.date || existing.dateKey;

    if (data.date) {
      const duplicate = await db.collection("holidays").findOne({
        _id: { $ne: holidayId },
        dateKey: newDateKey,
      });

      if (duplicate) {
        return NextResponse.json(
          {
            success: false,
            message: "Another holiday already exists on this date.",
          },
          { status: 409 }
        );
      }
    }

    const update = {
      ...data,
      updatedBy: user._id,
      updatedAt: new Date(),
    };

    if (data.date) {
      update.dateKey = data.date;
    }

    await db.collection("holidays").updateOne(
      { _id: holidayId },
      { $set: update }
    );

    const holiday = await db.collection("holidays").findOne({
      _id: holidayId,
    });

    return NextResponse.json({
      success: true,
      message: "Holiday updated successfully.",
      holiday,
    });
  } catch (error) {
    return handleError(error);
  }
}

// DELETE: Delete holiday (Admin/HR only)
export async function DELETE(request, context) {
  try {
    const user = await requireAuth();

    if (!MANAGEMENT_ROLES.includes(user.role)) {
      return NextResponse.json(
        {
          success: false,
          message: "Only Admin and HR can delete holidays.",
        },
        { status: 403 }
      );
    }

    const id = await getHolidayId(context);

    if (!isValidId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid holiday ID." },
        { status: 400 }
      );
    }

    const db = await connectDB();

    const result = await db.collection("holidays").deleteOne({
      _id: new ObjectId(id),
    });

    if (result.deletedCount === 0) {
      return NextResponse.json(
        { success: false, message: "Holiday not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Holiday deleted successfully.",
    });
  } catch (error) {
    return handleError(error);
  }
}
