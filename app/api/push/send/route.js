
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { sendPushNotification } from "@/lib/push";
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

    const role = String(session.user.role || "").toLowerCase();

    if (!["admin", "hr"].includes(role)) {
      return NextResponse.json(
        { success: false, message: "Access denied" },
        { status: 403 }
      );
    }

    const body = await request.json();

    const { title, message, userId, sendToAll, url } = body;

    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.length > 100 ||
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 500
    ) {
      return NextResponse.json(
        { success: false, message: "Valid title and message are required." },
        { status: 400 }
      );
    }

    if (!sendToAll && !userId) {
      return NextResponse.json(
        { success: false, message: "Select an employee or send to all." },
        { status: 400 }
      );
    }

    const notificationUrl =
      typeof url === "string" &&
      url.startsWith("/") &&
      !url.startsWith("//")
        ? url
        : "/dashboard";

    const db = await connectDB();
    const collection = db.collection("push_subscriptions");

    const filter = sendToAll
      ? { active: true }
      : { userId: String(userId), active: true };

    const subscriptions = await collection.find(filter).toArray();

    if (!subscriptions.length) {
      return NextResponse.json(
        { success: false, message: "No active subscriptions found." },
        { status: 404 }
      );
    }

    const payload = {
      title: title.trim(),
      body: message.trim(),
      url: notificationUrl,
      tag: `hrms-${Date.now()}`,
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

    const failed = results.length - sent;

    return NextResponse.json({
      success: sent > 0,
      message: `Notification sent to ${sent} device(s).`,
      sent,
      failed,
    });
  } catch (error) {
    console.error("Send notification error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to send notification." },
      { status: 500 }
    );
  }
}
