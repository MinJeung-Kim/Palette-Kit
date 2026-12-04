// Anthropic Claude 어댑터 (.claude/wiki/integrations.md).
// 브라우저 직접 호출 헤더(anthropic-dangerous-direct-browser-access)는 이 파일에서만 붙인다.
import { z } from 'zod';

import { requestJson } from '../lib/http';
import type { SseEvent } from '../lib/sse';
import {
  type AIAdapter,
  type AIErrorKind,
  classifyConnection,
  CONNECTION_TIMEOUT_MS,
  parseJsonText,
  runChatStream,
  type StreamEventUpdate,
} from './aiAdapter';

const API_BASE = 'https://api.anthropic.com/v1';
const ANTHROPIC_VERSION = '2023-06-01';
/** 출력 토큰 한도로 끝났을 때의 stop_reason */
const STOP_MAX_TOKENS = 'max_tokens';

function claudeHeaders(apiKey: string): Record<string, string> {
  return {
    'x-api-key': apiKey,
    'anthropic-version': ANTHROPIC_VERSION,
    'anthropic-dangerous-direct-browser-access': 'true',
  };
}

// Messages API 스트림 이벤트 중 쓰는 것만 읽는다 (content_block_delta, message_delta, error)
const streamEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('content_block_delta'),
    delta: z.object({ type: z.string(), text: z.string().optional() }),
  }),
  z.object({
    type: z.literal('message_delta'),
    delta: z.object({ stop_reason: z.string().nullable().optional() }),
  }),
  z.object({ type: z.literal('error'), error: z.object({ type: z.string() }) }),
]);

/** 스트림 안 error 이벤트 종류 → 내부 에러 종류 */
const STREAM_ERRORS: Record<string, AIErrorKind> = {
  overloaded_error: 'unavailable',
  api_error: 'unavailable',
  rate_limit_error: 'rate-limited',
  authentication_error: 'invalid-key',
  permission_error: 'forbidden',
};

function decodeClaudeEvent(event: SseEvent): StreamEventUpdate {
  const parsed = streamEventSchema.safeParse(parseJsonText(event.data));
  if (!parsed.success) return {};
  const data = parsed.data;
  if (data.type === 'content_block_delta') {
    return data.delta.type === 'text_delta' ? { text: data.delta.text } : {};
  }
  if (data.type === 'message_delta') {
    return { truncated: data.delta.stop_reason === STOP_MAX_TOKENS };
  }
  return { error: STREAM_ERRORS[data.error.type] ?? 'unknown' };
}

export const claudeAdapter: AIAdapter = {
  async checkConnection({ apiKey, model }) {
    const result = await requestJson({
      method: 'GET',
      url: `${API_BASE}/models/${encodeURIComponent(model)}`,
      headers: claudeHeaders(apiKey),
      timeoutMs: CONNECTION_TIMEOUT_MS,
    });
    return classifyConnection(result);
  },

  streamChat({ apiKey, model }, request) {
    return runChatStream({
      url: `${API_BASE}/messages`,
      headers: { ...claudeHeaders(apiKey), 'content-type': 'application/json' },
      // Messages API에는 JSON 응답 옵션이 없어 시스템 프롬프트로 JSON만 내도록 강제한다
      body: {
        model,
        max_tokens: request.maxOutputTokens,
        system: request.system,
        messages: request.messages,
        stream: true,
      },
      request,
      decodeEvent: decodeClaudeEvent,
    });
  },
};
