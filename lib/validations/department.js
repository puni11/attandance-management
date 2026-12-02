
import { z } from "zod";

export const departmentSchema = z.object({
  name: z.string().trim().min(2).max(100),

  code: z.string()
    .trim()
    .min(2)
    .max(15)
    .regex(/^[A-Z0-9_-]+$/i),

  description: z.string().trim().max(500).optional().default(""),

  departmentHeadId: z.string().nullable().optional(),
});
