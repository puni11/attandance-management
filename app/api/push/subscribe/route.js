
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { auth } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const subscription = body.subscription;

    if (
      !subscription?.endpoint ||
      !subscription?.keys?.p256dh ||
      !subscription?.keys?.auth
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid push subscription",
        },
        { status: 400 }
      );
    }

    const db = await connectDB();

    const now = new Date();

    await db.collection("push_subscriptions").updateOne(
      {
        endpoint: subscription.endpoint,
      },
      {
        $set: {
          userId: String(session.user.id),
          employeeCode: session.user.employeeCode || null,
          subscription,
          updatedAt: now,
          active: true,
        },
        $setOnInsert: {
          createdAt: now,
        },
      },
      {
        upsert: true,
      }
    );

    return NextResponse.json({
      success: true,
      message: "Push subscription saved successfully",
    });
  } catch (error) {
    console.error("Push subscription error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to save push subscription",
      },
      { status: 500 }
    );
  }
}
