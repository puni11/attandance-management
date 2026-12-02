
import { z } from "zod";

const dateSchema = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}, "Enter a valid date in YYYY-MM-DD format.");

export const createHolidaySchema = z.object({
  name: z.string().trim().min(2).max(100),
  date: dateSchema,
  description: z.string().trim().max(500).optional().default(""),
  type: z.enum([
    "national",
    "regional",
    "company",
    "optional",
  ]).default("company"),
  status: z.enum(["active", "inactive"]).default("active"),
});

export const updateHolidaySchema = createHolidaySchema.partial();
