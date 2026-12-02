
import { z } from "zod";

const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Invalid time format. Use HH:mm.");

export const workScheduleSchema = z
  .object({
    officeStartTime: timeSchema,
    officeEndTime: timeSchema,
    latestCheckIn: timeSchema,
    gracePeriodMinutes: z.coerce.number().int().min(0).max(180),
    requiredWorkingMinutes: z.coerce.number().int().min(1).max(1440),
    lateArrivalRequiredMinutes: z.coerce.number().int().min(1).max(1440),
    saturday: z
      .object({
        enabled: z.boolean().default(false),
        mode: z.literal("wfh").default("wfh"),
        requiredWorkingMinutes: z.coerce.number().int().min(1).max(1440).default(360),
      })
      .default({
        enabled: false,
        mode: "wfh",
        requiredWorkingMinutes: 360,
      }),
  })
  .refine(
    (value) => value.officeEndTime > value.officeStartTime,
    {
      message: "Office end time must be later than office start time.",
      path: ["officeEndTime"],
    }
  )
  .refine(
    (value) =>
      value.lateArrivalRequiredMinutes >= value.requiredWorkingMinutes,
    {
      message:
        "Late arrival working time cannot be less than normal working time.",
      path: ["lateArrivalRequiredMinutes"],
    }
  );

const baseEmployeeSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254).transform((v) => v.toLowerCase()),
  employeeCode: z.string().trim().min(2).max(30).transform((v) => v.toUpperCase()),
  role: z.enum(["employee", "manager", "hr"]),
  phone: z.string().trim().max(20).optional().default(""),
  departmentId: z.string().nullable().optional().default(null),
  reportingManagerId: z.string().nullable().optional().default(null),
  joiningDate: z.string().min(1),
  workSchedule: workScheduleSchema,
});

export const createEmployeeSchema = baseEmployeeSchema.extend({
  password: z.string().min(12).max(128),
});

export const updateEmployeeSchema = baseEmployeeSchema
  .partial()
  .extend({
    password: z.string().min(12).max(128).optional(),
  });
