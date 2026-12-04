// OpenAI 어댑터 (.claude/wiki/integrations.md).
import { z } from 'zod';

import { requestJson } from '../lib/http';
import type { SseEvent } from '../lib/sse';
import {
  type AIAdapter,
  classifyConnection,
  CONNECTION_TIMEOUT_MS,
  parseJsonText,
  runChatStream,
  type StreamEventUpdate,
} from './aiAdapter';

const API_BASE = 'https://api.openai.com/v1';
/** 스트림 끝 표시 */
const STREAM_DONE = '[DONE]';
/** 출력 토큰 한도로 끝났을 때의 finish_reason */
const FINISH_LENGTH = 'length';

function authHeaders(apiKey: string): Record<string, string> {
  return { Authorization: `Bearer ${apiKey}` };
}

const chunkSchema = z.object({
  choices: z.array(
    z.object({
      delta: z.object({ content: z.string().nullable().optional() }).optional(),
      finish_reason: z.string().nullable().optional(),
    }),
  ),
});

const streamErrorSchema = z.object({ error: z.object({}) });

function decodeOpenAIEvent(event: SseEvent): StreamEventUpdate {
  if (event.data === STREAM_DONE) return {};
  const json = parseJsonText(event.data);
  const chunk = chunkSchema.safeParse(json);
  if (!chunk.success) return streamErrorSchema.safeParse(json).success ? { error: 'unknown' } : {};
  const choice = chunk.data.choices[0];
  if (!choice) return {};
  return {
    text: choice.delta?.content ?? undefined,
    truncated: choice.finish_reason === FINISH_LENGTH,
  };
}

export const openaiAdapter: AIAdapter = {
  async checkConnection({ apiKey, model }) {
    const result = await requestJson({
      method: 'GET',
      url: `${API_BASE}/models/${encodeURIComponent(model)}`,
      headers: authHeaders(apiKey),
      timeoutMs: CONNECTION_TIMEOUT_MS,
    });
    return classifyConnection(result);
  },

  streamChat({ apiKey, model }, request) {
    return runChatStream({
      url: `${API_BASE}/chat/completions`,
      headers: { ...authHeaders(apiKey), 'content-type': 'application/json' },
      // 새 모델은 system 대신 developer 역할을 쓰고, max_tokens는 폐기 예정이라 max_completion_tokens를 쓴다
      body: {
        model,
        messages: [{ role: 'developer', content: request.system }, ...request.messages],
        max_completion_tokens: request.maxOutputTokens,
        response_format: { type: 'json_object' },
        stream: true,
      },
      request,
      decodeEvent: decodeOpenAIEvent,
    });
  },
};
