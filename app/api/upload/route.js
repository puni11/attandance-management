
import { NextResponse } from "next/server";
import { put } from "@vercel/blob";

import { requireRole } from "@/lib/permissions";
import { ROLES } from "@/lib/constants";

export const runtime = "nodejs";

const ALLOWED_ROLES = [
  ROLES.EMPLOYEE,
  ROLES.MANAGER,
  ROLES.HR,
  ROLES.ADMIN,
];

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function isValidImage(bytes, type) {
  if (type === "image/jpeg") {
    return (
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff
    );
  }

  if (type === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }

  if (type === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes.toString("ascii", 0, 4) === "RIFF" &&
      bytes.toString("ascii", 8, 12) === "WEBP"
    );
  }

  return false;
}

function handleError(error) {
  console.error("Profile image upload error:", error);

  if (error.message === "UNAUTHORIZED") {
    return NextResponse.json(
      { success: false, message: "Please log in." },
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
      message: "Unable to upload image.",
    },
    { status: 500 }
  );
}

export async function POST(request) {
  try {
    const user = await requireRole(ALLOWED_ROLES);

    const formData = await request.formData();

    const file = formData.get("file");
    const type = formData.get("type");

    if (!file || typeof file.arrayBuffer !== "function") {
      return NextResponse.json(
        { success: false, message: "Please select an image." },
        { status: 400 }
      );
    }

    if (!["avatar", "cover"].includes(type)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid image type. Use avatar or cover.",
        },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES[file.type]) {
      return NextResponse.json(
        {
          success: false,
          message: "Only JPG, PNG and WebP images are allowed.",
        },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          success: false,
          message: "Image must be between 1 byte and 5 MB.",
        },
        { status: 400 }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());

    if (!isValidImage(bytes, file.type)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid image file.",
        },
        { status: 400 }
      );
    }

    const extension = ALLOWED_TYPES[file.type];

    const blob = await put(
      `profiles/${String(user._id)}/${type}.${extension}`,
      new Blob([bytes], { type: file.type }),
      {
        access: "public",
        addRandomSuffix: true,
        contentType: file.type,
        cacheControlMaxAge: 31536000,
      }
    );

    return NextResponse.json({
      success: true,
      message: "Image uploaded successfully.",
      image: {
        url: blob.url,
        pathname: blob.pathname,
        type,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
