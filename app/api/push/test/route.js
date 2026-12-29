
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { sendPushNotification } from "@/lib/push";
import { auth } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST() {
  try {
    // Authenticate the logged-in user
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized",
        },
        { status: 401 }
      );
    }

    // Connect to MongoDB
    const db = await connectDB();
    const collection = db.collection("push_subscriptions");

    // Get ALL active subscriptions across ALL users
    const subscriptions = await collection
      .find({
        active: true,
      })
      .toArray();

    if (!subscriptions.length) {
      return NextResponse.json(
        {
          success: false,
          message: "No active push subscriptions found.",
        },
        { status: 404 }
      );
    }

    // Notification payload
    const payload = {
      title: "GRRAS HRMS",
      body: "Great! Your push notifications are working successfully.",
      url: "/dashboard/attendance",
      tag: "hrms-test",
    };

    // Send notification to every active subscription
    const results = await Promise.allSettled(
      subscriptions.map(async (item) => {
        try {
          const response = await sendPushNotification(
            item.subscription,
            payload
          );

          return {
            subscriptionId: item._id.toString(),
            userId: item.userId,
            success: true,
            statusCode: response.statusCode || 201,
          };
        } catch (error) {
          console.error("Push delivery failed:", {
            subscriptionId: item._id.toString(),
            userId: item.userId,
            statusCode: error.statusCode,
            message: error.message,
          });

          // Deactivate expired subscriptions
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

    const failed = results.length - sent;

    return NextResponse.json({
      success: sent > 0,
      message: `${sent} notification(s) accepted by push service.`,
      totalSubscriptions: subscriptions.length,
      sent,
      failed,
      results: results.map((result, index) => ({
        subscription: index + 1,
        status: result.status,
        ...(result.status === "fulfilled"
          ? result.value
          : {
              success: false,
              error:
                result.reason?.message ||
                "Push notification failed",
              statusCode: result.reason?.statusCode || null,
            }),
      })),
    });
  } catch (error) {
    console.error("Test push notification error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error.message || "Unable to send test notification.",
      },
      { status: 500 }
    );
  }
}
