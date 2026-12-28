
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { sendPushNotification } from "@/lib/push";
import { auth } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST() {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const db = await connectDB();
    const collection = db.collection("push_subscriptions");

    const subscriptions = await collection
      .find({
        userId: String(session.user.id),
        active: true,
      })
      .toArray();

    if (!subscriptions.length) {
      return NextResponse.json(
        {
          success: false,
          message: "No active push subscription found. Enable notifications first.",
        },
        { status: 404 }
      );
    }

    const payload = {
      title: "Attendify HRMS",
      body: "Great! Your push notifications are working successfully.",
      url: "/dashboard",
      tag: "hrms-test",
    };

    const results = await Promise.allSettled(
      subscriptions.map(async (item) => {
        try {
          await sendPushNotification(item.subscription, payload);
          return true;
        } catch (error) {
          if ([404, 410].includes(error.statusCode)) {
            await collection.updateOne(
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

    return NextResponse.json({
      success: sent > 0,
      message: `${sent} notification(s) sent successfully.`,
      sent,
      failed: results.length - sent,
    });
  } catch (error) {
    console.error("Test push notification error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to send test notification.",
      },
      { status: 500 }
    );
  }
}
