
import { z } from "zod";

const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be in HH:mm format.");

export const attendancePolicySchema = z
  .object({
    defaultOfficeStartTime: timeSchema,
    defaultOfficeEndTime: timeSchema,

    latestCheckIn: timeSchema,
    gracePeriodMinutes: z.coerce.number().int().min(0).max(180),

    requiredWorkingMinutes: z.coerce.number().int().min(1).max(1440),
    lateArrivalRequiredMinutes: z.coerce.number().int().min(1).max(1440),

    officeRadiusMeters: z.coerce.number().int().min(10).max(1000),
    wfhRadiusMeters: z.coerce.number().int().min(10).max(1000),

    requireGpsForOffice: z.boolean(),
    requireGpsForWfh: z.boolean(),

    lateArrivalApprovalRequired: z.boolean(),
    afterCutoffHalfDay: z.boolean(),

    staticQrEnabled: z.boolean(),
  })
  .strict()
  .refine(
    (policy) => policy.defaultOfficeEndTime > policy.defaultOfficeStartTime,
    {
      message: "Office end time must be later than office start time.",
      path: ["defaultOfficeEndTime"],
    }
  )
  .refine(
    (policy) =>
      policy.lateArrivalRequiredMinutes >= policy.requiredWorkingMinutes,
    {
      message: "Late arrival working time cannot be less than normal working time.",
      path: ["lateArrivalRequiredMinutes"],
    }
  );
