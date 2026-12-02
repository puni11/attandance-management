
import "server-only";

import { ObjectId } from "mongodb";
import { connectDB } from "@/lib/mongodb";
import { auth } from "./auth";

export async function getCurrentUser() {
  const session = await auth();

  if (!session?.user?.id || !ObjectId.isValid(session.user.id)) {
    return null;
  }

  const db = await connectDB();

  const user = await db.collection("users").findOne(
    {
      _id: new ObjectId(session.user.id),
      status: "active",
    },
    {
      projection: {
        passwordHash: 0,
      },
    }
  );

  return user;
}

export async function requireAuth() {
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("UNAUTHORIZED");
  }

  return user;
}

export async function requireRole(allowedRoles = []) {
  const user = await requireAuth();

  if (!allowedRoles.includes(user.role)) {
    throw new Error("FORBIDDEN");
  }

  return user;
}
