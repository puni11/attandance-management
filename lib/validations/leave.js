
import { z } from "zod";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD.");

export const createLeaveSchema = z
  .object({
    startDate: dateSchema,
    endDate: dateSchema,
    duration: z.enum(["full_day", "half_day"]),
    halfDayPeriod: z.enum(["first_half", "second_half"]).nullable().optional(),
    reason: z.string().trim().min(5).max(1000),
  })
  .superRefine((data, ctx) => {
    if (data.endDate < data.startDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "End date cannot be before start date.",
      });
    }

    if (
      data.duration === "half_day" &&
      data.startDate !== data.endDate
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "Half-day leave must be for a single date.",
      });
    }

    if (
      data.duration === "half_day" &&
      !data.halfDayPeriod
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["halfDayPeriod"],
        message: "Select first half or second half.",
      });
    }

    if (
      data.duration === "full_day" &&
      data.halfDayPeriod
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["halfDayPeriod"],
        message: "Half-day period is only required for half-day leave.",
      });
    }
  });
