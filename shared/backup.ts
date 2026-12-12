import { z } from "zod";

const daySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((day) => {
    const date = new Date(`${day}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
  }, "día inválido");

const isoDate = z.string().refine((value) => !Number.isNaN(Date.parse(value)), "fecha inválida");

export const backupSchema = z.object({
  version: z.literal(1),
  exportedAt: isoDate,
  habits: z.array(
    z.object({
      name: z.string().trim().min(1).max(80),
      quota: z.number().int().min(1).max(7),
      color: z
        .string()
        .regex(/^#[0-9a-f]{6}$/i)
        .nullable(),
      createdAt: isoDate,
      archivedAt: isoDate.nullable(),
      checks: z.array(daySchema),
    }),
  ),
});

export type Backup = z.infer<typeof backupSchema>;
