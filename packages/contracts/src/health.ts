import { z } from 'zod';

/** `GET /api/health` 응답 */
export const healthResponseSchema = z.object({ status: z.literal('ok') });

export type HealthResponse = z.infer<typeof healthResponseSchema>;
