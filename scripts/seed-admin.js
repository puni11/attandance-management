


import { MongoClient } from "mongodb";
import bcrypt from "bcryptjs";

async function seedAdmin() {
  const {
    MONGODB_URI,
    MONGODB_DB,
    ADMIN_NAME,
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
  } = process.env;

  if (
    !MONGODB_URI ||
    !MONGODB_DB ||
    !ADMIN_NAME ||
    !ADMIN_EMAIL ||
    !ADMIN_PASSWORD
  ) {
    throw new Error("Missing required environment variables");
  }

  if (ADMIN_PASSWORD.length < 12) {
    throw new Error("Admin password must be at least 12 characters");
  }

  const client = new MongoClient(MONGODB_URI);

  try {
    await client.connect();

    const db = client.db(MONGODB_DB);
    const users = db.collection("users");

    await users.createIndex(
      { email: 1 },
      { unique: true }
    );

    const email = ADMIN_EMAIL.trim().toLowerCase();

    const existing = await users.findOne({ email });

    if (existing) {
      console.log("An account with this email already exists.");
      return;
    }

    const passwordHash = await bcrypt.hash(
      ADMIN_PASSWORD,
      12
    );

    await users.insertOne({
      name: ADMIN_NAME.trim(),
      email,
      passwordHash,

      role: "admin",
      status: "active",

      employeeCode: "ADM-001",

      departmentId: null,
      reportingManagerId: null,

      createdAt: new Date(),
      updatedAt: new Date(),
    });

    console.log("Admin account created successfully.");

  } finally {
    await client.close();
  }
}

seedAdmin().catch((error) => {
  console.error("Admin seed failed:", error.message);
  process.exitCode = 1;
});
