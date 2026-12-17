import { z } from "zod";

/** Skema bersama untuk hasil AI yang divalidasi sebelum dipakai UI. */

export const aiHealthSchema = z.object({
  ok: z.boolean(),
  message: z.string().min(1).max(200),
});

export type AiHealthPayload = z.infer<typeof aiHealthSchema>;

export const aiHealthStatusSchema = z.object({
  status: z.enum(["ready", "unconfigured", "unreachable"]),
  message: z.string(),
  model: z.string().nullable(),
  latencyMs: z.number().nullable(),
  checkedAt: z.string(),
});

export type AiHealthStatus = z.infer<typeof aiHealthStatusSchema>;
