// Google Gemini 어댑터 (.claude/wiki/integrations.md).
// 키는 x-goog-api-key 헤더로만 보낸다. ?key= 쿼리는 주소가 기록·로그에 남으므로 쓰지 않는다.
import { z } from 'zod';

import { requestJson } from '../lib/http';
import type { SseEvent } from '../lib/sse';
import {
  type AIAdapter,
  type AIChatTurn,
  classifyConnection,
  classifyHttpStatus,
  CONNECTION_TIMEOUT_MS,
  parseJsonText,
  runChatStream,
  type StreamEventUpdate,
} from './aiAdapter';

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const HTTP_BAD_REQUEST = 400;
const INVALID_KEY_REASON = 'API_KEY_INVALID';
/** 출력 토큰 한도로 끝났을 때의 finishReason */
const FINISH_MAX_TOKENS = 'MAX_TOKENS';

function keyHeader(apiKey: string): Record<string, string> {
  return { 'x-goog-api-key': apiKey };
}

// Gemini는 잘못된 키를 401이 아니라 400 + reason API_KEY_INVALID로 알린다
const errorBodySchema = z.object({
  error: z.object({
    details: z.array(z.object({ reason: z.string().optional() })).optional(),
  }),
});

function isInvalidKeyResponse(status: number, body: unknown): boolean {
  if (status !== HTTP_BAD_REQUEST) return false;
  const parsed = errorBodySchema.safeParse(body);
  return (
    parsed.success &&
    (parsed.data.error.details ?? []).some((detail) => detail.reason === INVALID_KEY_REASON)
  );
}

const chunkSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z
              .array(z.object({ text: z.string().optional(), thought: z.boolean().optional() }))
              .optional(),
          })
          .optional(),
        finishReason: z.string().optional(),
      }),
    )
    .optional(),
});

function decodeGeminiEvent(event: SseEvent): StreamEventUpdate {
  const parsed = chunkSchema.safeParse(parseJsonText(event.data));
  const candidate = parsed.success ? parsed.data.candidates?.[0] : undefined;
  if (!candidate) return {};
  // 생각(thought) 파트는 응답 본문이 아니므로 버린다
  const text = (candidate.content?.parts ?? [])
    .filter((part) => !part.thought)
    .map((part) => part.text ?? '')
    .join('');
  return { text, truncated: candidate.finishReason === FINISH_MAX_TOKENS };
}

/** Gemini 대화 역할은 user / model이다 */
function toGeminiContent(turn: AIChatTurn) {
  return { role: turn.role === 'assistant' ? 'model' : 'user', parts: [{ text: turn.content }] };
}

export const geminiAdapter: AIAdapter = {
  async checkConnection({ apiKey, model }) {
    const result = await requestJson({
      method: 'GET',
      url: `${API_BASE}/models/${encodeURIComponent(model)}`,
      headers: keyHeader(apiKey),
      timeoutMs: CONNECTION_TIMEOUT_MS,
    });
    if (result.ok && isInvalidKeyResponse(result.status, result.body)) return 'invalid-key';
    return classifyConnection(result);
  },

  streamChat({ apiKey, model }, request) {
    return runChatStream({
      url: `${API_BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
      headers: { ...keyHeader(apiKey), 'content-type': 'application/json' },
      body: {
        systemInstruction: { parts: [{ text: request.system }] },
        contents: request.messages.map(toGeminiContent),
        generationConfig: {
          responseMimeType: 'application/json',
          maxOutputTokens: request.maxOutputTokens,
        },
      },
      request,
      decodeEvent: decodeGeminiEvent,
      classifyError: (status, body) =>
        isInvalidKeyResponse(status, body) ? 'invalid-key' : classifyHttpStatus(status),
    });
  },
};
