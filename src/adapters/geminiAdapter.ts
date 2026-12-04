// Google Gemini 어댑터 (.claude/wiki/integrations.md).
// 키는 x-goog-api-key 헤더로만 보낸다. ?key= 쿼리는 주소가 기록·로그에 남으므로 쓰지 않는다.
import { z } from 'zod';

import { requestJson } from '../lib/http';
import { type AIAdapter, classifyConnection, CONNECTION_TIMEOUT_MS } from './aiAdapter';

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const HTTP_BAD_REQUEST = 400;
const INVALID_KEY_REASON = 'API_KEY_INVALID';

// Gemini는 잘못된 키를 401이 아니라 400 + reason API_KEY_INVALID로 알린다
const errorBodySchema = z.object({
  error: z.object({
    details: z.array(z.object({ reason: z.string().optional() })).optional(),
  }),
});

function isInvalidKeyResponse(body: unknown): boolean {
  const parsed = errorBodySchema.safeParse(body);
  return (
    parsed.success &&
    (parsed.data.error.details ?? []).some((detail) => detail.reason === INVALID_KEY_REASON)
  );
}

export const geminiAdapter: AIAdapter = {
  async checkConnection({ apiKey, model }) {
    const result = await requestJson({
      method: 'GET',
      url: `${API_BASE}/models/${encodeURIComponent(model)}`,
      headers: { 'x-goog-api-key': apiKey },
      timeoutMs: CONNECTION_TIMEOUT_MS,
    });
    if (result.ok && result.status === HTTP_BAD_REQUEST && isInvalidKeyResponse(result.body)) {
      return 'invalid-key';
    }
    return classifyConnection(result);
  },
};
