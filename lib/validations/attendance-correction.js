
import { z } from "zod";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  }, "Invalid calendar date");

const timeSchema = z
  .string()
  .regex(
    /^([01]\d|2[0-3]):[0-5]\d$/,
    "Time must be in HH:mm format"
  );

export const createAttendanceCorrectionSchema = z
  .object({
    dateKey: dateSchema,

    correctionType: z.enum([
      "missed_check_in",
      "missed_check_out",
      "incorrect_timing",
    ]),

    requestedCheckIn: timeSchema.nullable().optional(),
    requestedCheckOut: timeSchema.nullable().optional(),

    reason: z
      .string()
      .trim()
      .min(10, "Please provide at least 10 characters")
      .max(1000, "Reason cannot exceed 1000 characters"),
  })
  .superRefine((data, ctx) => {
    if (
      data.correctionType === "missed_check_in" &&
      !data.requestedCheckIn
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["requestedCheckIn"],
        message: "Requested check-in time is required",
      });
    }

    if (
      data.correctionType === "missed_check_out" &&
      !data.requestedCheckOut
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["requestedCheckOut"],
        message: "Requested check-out time is required",
      });
    }

    if (data.correctionType === "incorrect_timing") {
      if (!data.requestedCheckIn && !data.requestedCheckOut) {
        ctx.addIssue({
          code: "custom",
          path: ["requestedCheckIn"],
          message: "Provide at least one corrected time",
        });
      }
    }

    if (
      data.requestedCheckIn &&
      data.requestedCheckOut &&
      data.requestedCheckOut <= data.requestedCheckIn
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["requestedCheckOut"],
        message: "Check-out must be later than check-in",
      });
    }
  });
