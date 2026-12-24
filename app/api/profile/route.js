import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { connectDB } from "@/lib/mongodb";
import { requireRole } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";

export const runtime = "nodejs";

const ALLOWED_ROLES = [
  ROLES.EMPLOYEE,
  ROLES.MANAGER,
  ROLES.HR,
  ROLES.ADMIN,
];

const PROFILE_FIELDS = [
  "name",
  "phone",
  "personalEmail",
  "dateOfBirth",
  "gender",
  "address",
  "bio",
  "emergencyContact",
  "avatarUrl",
  "coverImageUrl",
  "teamsChatUrl",
];

function fail(message, status = 400) {
  return NextResponse.json(
    { success: false, message },
    { status }
  );
}

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function validBlobUrl(value) {
  if (value === null) return true;

  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      url.hostname.endsWith(".public.blob.vercel-storage.com")
    );
  } catch {
    return false;
  }
}

function validTeamsChatUrl(value) {
  if (!value) return true;

  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      (
        url.hostname === "teams.microsoft.com" ||
        url.hostname.endsWith(".teams.microsoft.com") ||
        url.hostname === "teams.live.com"
      )
    );
  } catch {
    return false;
  }
}

function cleanString(value, maxLength) {
  if (typeof value !== "string") return null;

  const cleaned = value.trim();

  if (cleaned.length > maxLength) return null;

  return cleaned;
}

function validateProfile(payload) {
  const update = {};

  for (const key of Object.keys(payload)) {
    if (!PROFILE_FIELDS.includes(key)) {
      return `Field "${key}" cannot be updated.`;
    }
  }

  if (Object.keys(payload).length === 0) {
    return "No profile information provided.";
  }

  if (payload.name !== undefined) {
    const value = cleanString(payload.name, 100);

    if (!value || value.length < 2) {
      return "Name must contain between 2 and 100 characters.";
    }

    update.name = value;
  }

  if (payload.phone !== undefined) {
    const value = cleanString(payload.phone, 20);

    if (value === null) return "Invalid phone number.";

    update.phone = value;
  }

  if (payload.personalEmail !== undefined) {
    const value = cleanString(payload.personalEmail, 254);

    if (value === null) return "Invalid personal email.";

    if (
      value &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
    ) {
      return "Invalid personal email address.";
    }

    update.personalEmail = value.toLowerCase();
  }

  if (payload.dateOfBirth !== undefined) {
    const value = payload.dateOfBirth;

    if (value !== null && !validDate(value)) {
      return "Invalid date of birth.";
    }

    update.dateOfBirth = value;
  }

  if (payload.gender !== undefined) {
    const allowed = ["male", "female", "other", "prefer_not_to_say"];

    if (payload.gender !== null && !allowed.includes(payload.gender)) {
      return "Invalid gender value.";
    }

    update.gender = payload.gender;
  }

  if (payload.address !== undefined) {
    const value = cleanString(payload.address, 500);

    if (value === null) return "Address is too long or invalid.";

    update.address = value;
  }

  if (payload.bio !== undefined) {
    const value = cleanString(payload.bio, 500);

    if (value === null) return "Bio cannot exceed 500 characters.";

    update.bio = value;
  }

  if (payload.teamsChatUrl !== undefined) {
    const value = cleanString(payload.teamsChatUrl, 1000);

    if (value === null) {
      return "Invalid Microsoft Teams URL.";
    }

    if (value && !validTeamsChatUrl(value)) {
      return "Enter a valid Microsoft Teams chat URL.";
    }

    update.teamsChatUrl = value;
  }

  if (payload.avatarUrl !== undefined) {
    if (
      payload.avatarUrl !== null &&
      (typeof payload.avatarUrl !== "string" ||
        !validBlobUrl(payload.avatarUrl))
    ) {
      return "Invalid profile image URL.";
    }

    update.avatarUrl = payload.avatarUrl;
  }

  if (payload.coverImageUrl !== undefined) {
    if (
      payload.coverImageUrl !== null &&
      (typeof payload.coverImageUrl !== "string" ||
        !validBlobUrl(payload.coverImageUrl))
    ) {
      return "Invalid cover image URL.";
    }

    update.coverImageUrl = payload.coverImageUrl;
  }

  if (payload.emergencyContact !== undefined) {
    const contact = payload.emergencyContact;

    if (contact === null) {
      update.emergencyContact = null;
    } else {
      if (
        !contact ||
        typeof contact !== "object" ||
        Array.isArray(contact)
      ) {
        return "Invalid emergency contact.";
      }

      const allowedKeys = ["name", "relationship", "phone"];

      if (
        Object.keys(contact).some(
          (key) => !allowedKeys.includes(key)
        )
      ) {
        return "Invalid emergency contact fields.";
      }

      const name = cleanString(contact.name || "", 100);
      const relationship = cleanString(
        contact.relationship || "",
        50
      );
      const phone = cleanString(contact.phone || "", 20);

      if (!name || name.length < 2) {
        return "Emergency contact name is required.";
      }

      if (!phone) {
        return "Emergency contact phone is required.";
      }

      if (relationship === null) {
        return "Invalid emergency contact relationship.";
      }

      update.emergencyContact = {
        name,
        relationship,
        phone,
      };
    }
  }

  return update;
}

function handleError(error) {
  console.error("Profile API error:", error);

  if (error.message === "UNAUTHORIZED") {
    return fail("Please log in.", 401);
  }

  if (error.message === "FORBIDDEN") {
    return fail("You do not have permission.", 403);
  }

  return fail("Unable to process profile request.", 500);
}

async function getCurrentUser() {
  const user = await requireRole(ALLOWED_ROLES);

  if (!ObjectId.isValid(String(user._id))) {
    throw new Error("UNAUTHORIZED");
  }

  return user;
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    const db = await connectDB();

    const profile = await db.collection("users").findOne(
      {
        _id: new ObjectId(String(user._id)),
      },
      {
        projection: {
          passwordHash: 0,
          forcePasswordChange: 0,
          createdBy: 0,
        },
      }
    );

    if (!profile) {
      return fail("User profile not found.", 404);
    }

    return NextResponse.json({
      success: true,
      profile: {
        ...profile,
        _id: profile._id.toString(),
        departmentId: profile.departmentId?.toString() || null,
        reportingManagerId:
          profile.reportingManagerId?.toString() || null,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request) {
  try {
    const user = await getCurrentUser();
    const db = await connectDB();

    let body;

    try {
      body = await request.json();
    } catch {
      return fail("Invalid JSON request.");
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return fail("Invalid profile data.");
    }

    const update = validateProfile(body);

    if (typeof update === "string") {
      return fail(update);
    }

    if (Object.keys(update).length === 0) {
      return fail("No valid profile information provided.");
    }

    update.updatedAt = new Date();

    const users = db.collection("users");

    const result = await users.updateOne(
      {
        _id: new ObjectId(String(user._id)),
      },
      {
        $set: update,
      }
    );

    if (result.matchedCount === 0) {
      return fail("User profile not found.", 404);
    }

    const profile = await users.findOne(
      {
        _id: new ObjectId(String(user._id)),
      },
      {
        projection: {
          passwordHash: 0,
          forcePasswordChange: 0,
          createdBy: 0,
        },
      }
    );

    return NextResponse.json({
      success: true,
      message: "Profile updated successfully.",
      profile: {
        ...profile,
        _id: profile._id.toString(),
        departmentId: profile.departmentId?.toString() || null,
        reportingManagerId:
          profile.reportingManagerId?.toString() || null,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
