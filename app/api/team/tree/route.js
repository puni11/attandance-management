import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { requireRole } from "@/lib/permissions";
import { connectDB } from "@/lib/mongodb";
import { getIndiaDateTime } from "@/lib/attendance/helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_ROLES = ["employee", "manager", "hr", "admin"];
const LEAVE_COLLECTION = "leave_requests"; // change to your collection name

const id = (value) => (value ? String(value) : null);

const toDateKey = (value) => {
  if (!value) return null;
  if (typeof value === "string") return value.slice(0, 10);
  return new Date(value).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
};

// Adjust these field names to match your leave documents
function normalizeLeave(leave) {
  const from = toDateKey(leave.fromDate || leave.startDate || leave.dateKey);
  return {
    _id: String(leave._id),
    type: leave.leaveType || leave.type || "Leave",
    from,
    to: toDateKey(leave.toDate || leave.endDate) || from,
    status: String(leave.status || "").toLowerCase(),
    reason: leave.reason || "",
  };
}

function groupBy(items) {
  const map = new Map();
  for (const item of items) {
    const key = String(item.employeeId);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return map;
}

export async function GET(request) {
  try {
    const user = await requireRole(ALLOWED_ROLES);
    const db = await connectDB();
    const { searchParams } = new URL(request.url);

    const today = getIndiaDateTime().dateKey;
    const date = searchParams.get("date") || today;
    const requestedId = searchParams.get("managerId");

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (requestedId && !ObjectId.isValid(requestedId))) {
      return NextResponse.json({ success: false, message: "Invalid filters." }, { status: 400 });
    }

    // Only HR and admin may open another person's tree
    const rootId =
      requestedId && ["hr", "admin"].includes(user.role)
        ? new ObjectId(requestedId)
        : new ObjectId(String(user._id));

    const [root] = await db.collection("users").aggregate([
      { $match: { _id: rootId } },
      {
        $graphLookup: {
          from: "users",
          startWith: "$_id",
          connectFromField: "_id",
          connectToField: "reportingManagerId",
          as: "team",
          maxDepth: 20,
        },
      },
      // Whitelist: password hash and private details never leave the database
      {
        $project: {
          name: 1,
          "team._id": 1, "team.name": 1, "team.email": 1, "team.phone": 1,
          "team.employeeCode": 1, "team.role": 1, "team.status": 1,
          "team.departmentId": 1, "team.reportingManagerId": 1,
          "team.joiningDate": 1, "team.avatarUrl": 1, "team.workSchedule": 1,
          "team.leaveAllocation": 1, "team.teamsChatUrl": 1,
        },
      },
    ]).toArray();

    if (!root) {
      return NextResponse.json({ success: false, message: "Manager not found." }, { status: 404 });
    }

    const everyone = root.team.filter((m) => String(m._id) !== String(rootId));
    const byId = new Map(everyone.map((m) => [String(m._id), m]));
    const members = everyone.filter((m) => m.status === "active");
    const ids = members.map((m) => m._id);
    // Handles employeeId saved as either ObjectId or string
    const anyIds = [...ids, ...ids.map(String)];

    // If a middle manager is inactive, move their reports up to the next active one
    const activeManagerId = (member) => {
      const seen = new Set();
      let managerId = id(member.reportingManagerId);
      while (managerId && managerId !== String(rootId) && !seen.has(managerId)) {
        seen.add(managerId);
        const manager = byId.get(managerId);
        if (!manager || manager.status === "active") break;
        managerId = id(manager.reportingManagerId);
      }
      return managerId;
    };

    const departmentIds = members.map((m) => m.departmentId).filter(Boolean);

    const [departments, attendance, leaves, corrections] = await Promise.all([
      db.collection("departments").find({ _id: { $in: departmentIds } }).project({ name: 1 }).toArray(),
      db.collection("attendance")
        .find({ employeeId: { $in: anyIds }, dateKey: { $gte: `${date.slice(0, 7)}-01`, $lte: date } })
        .toArray(),
      db.collection(LEAVE_COLLECTION)
        .find({ employeeId: { $in: anyIds } })
        .sort({ createdAt: -1 })
        .toArray(),
      db.collection("attendance_correction_requests")
        .find({ employeeId: { $in: anyIds }, status: "pending" })
        .sort({ createdAt: -1 })
        .toArray(),
    ]);

    const departmentNames = new Map(departments.map((d) => [String(d._id), d.name]));
    const attendanceMap = groupBy(attendance);
    const leaveMap = groupBy(leaves);
    const correctionMap = groupBy(corrections);

    const team = members.map((m) => {
      const key = String(m._id);
      const records = attendanceMap.get(key) || [];
      const day = records.find((r) => r.dateKey === date);
      const ownLeaves = (leaveMap.get(key) || []).map(normalizeLeave);
      const onLeave = ownLeaves.some((l) => l.status === "approved" && l.from <= date && date <= l.to);

      let status = "not_checked_in";
      if (day?.checkOut) status = "checked_out";
      else if (day?.checkIn) status = "checked_in";
      else if (onLeave) status = "on_leave";

      return {
        _id: key,
        managerId: activeManagerId(m),
        name: m.name || "Unnamed employee",
        email: m.email || "",
        phone: m.phone || "",
        employeeCode: m.employeeCode || "",
        role: m.role || "",
        departmentName: departmentNames.get(String(m.departmentId)) || "",
        joiningDate: toDateKey(m.joiningDate),
        avatarUrl: m.avatarUrl || "",
        teamsChatUrl: m.teamsChatUrl || "",
        workSchedule: m.workSchedule || null,
        leaveAllocation: m.leaveAllocation || null,
        attendance: {
          status,
          type: day?.attendanceType || null,
          checkIn: day?.checkIn?.time || null,
          checkOut: day?.checkOut?.time || null,
          workedMinutes: day?.workedMinutes || 0,
          isLate: Boolean(day?.isLate),
        },
        month: {
          presentDays: records.filter((r) => r.checkIn).length,
          lateDays: records.filter((r) => r.isLate).length,
          workedMinutes: records.reduce((sum, r) => sum + (r.workedMinutes || 0), 0),
        },
        leaves: ownLeaves.slice(0, 5),
        pendingLeaves: ownLeaves.filter((l) => l.status === "pending").length,
        corrections: (correctionMap.get(key) || []).map((c) => ({
          _id: String(c._id),
          dateKey: c.dateKey,
          type: c.correctionType,
          reason: c.reason,
        })),
      };
    });

    team.sort((a, b) => a.name.localeCompare(b.name));

    return NextResponse.json({
      success: true,
      date,
      root: { _id: String(rootId), name: root.name },
      team,
    });
  } catch (error) {
    console.error("Team tree GET error:", error);
    const status =
      error.message === "UNAUTHORIZED" ? 401 : error.message === "FORBIDDEN" ? 403 : 500;

    return NextResponse.json(
      { success: false, message: status === 500 ? "Failed to load your team." : error.message },
      { status }
    );
  }
}