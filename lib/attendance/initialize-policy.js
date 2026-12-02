
import "server-only";

import { connectDB } from "@/lib/mongodb";
import { DEFAULT_ATTENDANCE_POLICY } from "@/lib/attendance/policy";

export async function initializeAttendancePolicy() {
  const db = await connectDB();

  const officeCoordinates = {
    officeLatitude: 26.867395,
    officeLongitude: 75.802985,
  };

  await db.collection("settings").updateOne(
    { _id: "attendance_policy" },
    {
      $setOnInsert: {
        ...DEFAULT_ATTENDANCE_POLICY,
        ...officeCoordinates,
        createdAt: new Date(),
      },
      $set: {
        updatedAt: new Date(),
      },
    },
    { upsert: true }
  );

  return db.collection("settings").findOne({
    _id: "attendance_policy",
  });
}
