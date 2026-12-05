import { describe, expect, it } from 'vitest';

import { healthResponseSchema } from './health.js';

describe('health 응답 스키마', () => {
  it('status가 ok일 때만 통과한다', () => {
    expect(healthResponseSchema.safeParse({ status: 'ok' }).success).toBe(true);
    expect(healthResponseSchema.safeParse({ status: 'down' }).success).toBe(false);
  });
});
