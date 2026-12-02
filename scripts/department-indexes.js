
import { MongoClient } from "mongodb";

async function createIndexes() {
  const client = new MongoClient(process.env.MONGODB_URI);

  try {
    await client.connect();

    const db = client.db(process.env.MONGODB_DB);

    await db.collection("departments").createIndex(
      { code: 1 },
      { unique: true, name: "unique_department_code" }
    );

    await db.collection("departments").createIndex(
      { status: 1, name: 1 }
    );

    await db.collection("users").createIndex({
      departmentId: 1,
      status: 1,
    });
    

    await db.collection("attendance").createIndex(
  { employeeId: 1, dateKey: 1 },
  {
    unique: true,
    name: "unique_employee_attendance_date",
  }
);

await db.collection("attendance_late_approvals").createIndex(
  { employeeId: 1, dateKey: 1, status: 1 },
  { name: "employee_late_approval_lookup" }
);

await db.collection("attendance_late_approvals").createIndex(
  { reportingManagerId: 1, status: 1, createdAt: -1 },
  { name: "manager_late_approval_lookup" }
);
await db.collection("attendance_correction_requests").createIndex(
  { employeeId: 1, dateKey: -1 },
  { name: "correction_employee_date" }
);

await db.collection("attendance_correction_requests").createIndex(
  { reportingManagerId: 1, status: 1, createdAt: -1 },
  { name: "correction_manager_status" }
);

await db.collection("attendance_correction_requests").createIndex(
  { status: 1, createdAt: -1 },
  { name: "correction_status_created" }
);

await db.collection("attendance_correction_requests").createIndex(
  { attendanceId: 1, status: 1 },
  { name: "correction_attendance_status" }
);

    console.log("Department indexes created successfully");

  } finally {
    await client.close();
  }
}
await db.collection("attendance_correction_requests").createIndex(
  { employeeId: 1, dateKey: 1 },
  {
    unique: true,
    name: "unique_pending_correction_per_employee_date",
    partialFilterExpression: {
      status: "pending",
    },
  }
);
createIndexes().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
