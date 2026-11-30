import { z } from "zod";

export const phoneSchema = z
  .string()
  .transform((s) => s.replace(/[\s-]/g, ""))
  .transform((s) => (s.startsWith("0") && !s.startsWith("00") ? `+20${s.slice(1)}` : s.startsWith("00") ? `+${s.slice(2)}` : s))
  .refine((s) => /^\+[1-9]\d{7,14}$/.test(s), "invalid_phone");

export const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  gender: z.enum(["male", "female"]),
  birthYear: z
    .union([z.literal(""), z.coerce.number().int().min(1880).max(new Date().getFullYear())])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
  city: z.string().trim().max(60).optional(),
  adult: z.literal(true),
});

export const favorSchema = z.object({
  body: z.string().trim().min(5).max(280),
  category: z.enum(["travel", "local_help", "work", "paperwork", "other"]),
  city: z.string().trim().max(60).optional(),
  maxDegree: z.union([z.literal(1), z.literal(2)]),
  circleIds: z.array(z.string()).min(1),
  expiresIn: z.enum(["6h", "24h", "3d"]),
});

export type FavorForm = z.infer<typeof favorSchema>;
