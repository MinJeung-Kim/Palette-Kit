import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AIProvider } from '../types/palettekit';
import type { ChatCompletionRequest } from './aiAdapter';
import { AI_ADAPTERS } from './providerAdapters';

// 테스트 전용 가짜 키·가짜 응답 (.claude/rules/privacy.md). 실제 공급사는 호출하지 않는다.
const FAKE_KEY = 'sk-test-0000';
const REPLY = '{"type":"question","message":"어떤 화면인가요?"}';

const MODELS: Record<AIProvider, string> = {
  anthropic: 'claude-sonnet-5-5',
  openai: 'gpt-6.2-sol',
  gemini: 'gemini-4-hydrogen',
};

const ENDPOINTS: Record<AIProvider, string> = {
  anthropic: 'https://api.anthropic.com/v1/messages',
  openai: 'https://api.openai.com/v1/chat/completions',
  gemini:
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:streamGenerateContent?alt=sse',
};

/** 공급사별 SSE 본문: 응답 텍스트를 두 조각으로 나눠 보내고 종료 사유로 끝낸다 */
function providerStream(provider: AIProvider, parts: string[], truncated = false): string[] {
  if (provider === 'anthropic') {
    return [
      'event: message_start\ndata: {"type":"message_start","message":{}}\n\n',
      'event: ping\ndata: {"type":"ping"}\n\n',
      ...parts.map(
        (text) =>
          `event: content_block_delta\ndata: ${JSON.stringify({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })}\n\n`,
      ),
      `event: message_delta\ndata: ${JSON.stringify({ type: 'message_delta', delta: { stop_reason: truncated ? 'max_tokens' : 'end_turn' } })}\n\n`,
      'event: message_stop\ndata: {"type":"message_stop"}\n\n',
    ];
  }
  if (provider === 'openai') {
    return [
      `data: ${JSON.stringify({ choices: [{ delta: { role: 'assistant', content: '' }, finish_reason: null }] })}\n\n`,
      ...parts.map(
        (content) =>
          `data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason: null }] })}\n\n`,
      ),
      `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: truncated ? 'length' : 'stop' }] })}\n\n`,
      'data: [DONE]\n\n',
    ];
  }
  return parts.map(
    (text, i) =>
      `data: ${JSON.stringify({
        candidates: [
          {
            content: { role: 'model', parts: [{ text }] },
            ...(i === parts.length - 1 ? { finishReason: truncated ? 'MAX_TOKENS' : 'STOP' } : {}),
          },
        ],
      })}\r\n\r\n`,
  );
}

function mockStream(chunks: string[]) {
  const encoder = new TextEncoder();
  return vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
    Promise.resolve(
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
            controller.close();
          },
        }),
        { status: 200 },
      ),
    ),
  );
}

function chatRequest(overrides: Partial<ChatCompletionRequest> = {}): ChatCompletionRequest {
  return {
    system: 'Return JSON only.',
    messages: [
      { role: 'user', content: '빵집 홈페이지' },
      { role: 'assistant', content: '{"type":"question","message":"어떤 느낌인가요?"}' },
      { role: 'user', content: '따뜻하게' },
    ],
    maxOutputTokens: 4000,
    timeoutMs: 60_000,
    ...overrides,
  };
}

function sentRequest(fetchMock: ReturnType<typeof mockStream>) {
  const [url, init] = fetchMock.mock.calls[0] ?? [];
  const body: unknown = JSON.parse(String(init?.body));
  return { url: String(url), init, body };
}

const PROVIDERS: AIProvider[] = ['anthropic', 'openai', 'gemini'];

describe('공급사 어댑터 AI 채팅 스트리밍', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(PROVIDERS)(
    '%s: 나뉘어 온 텍스트 조각을 이어 응답 텍스트를 돌려주고 진행 글자 수를 알린다',
    async (provider) => {
      mockStream(providerStream(provider, [REPLY.slice(0, 20), REPLY.slice(20)]));
      const onProgress = vi.fn();

      await expect(
        AI_ADAPTERS[provider].streamChat(
          { apiKey: FAKE_KEY, model: MODELS[provider] },
          chatRequest({ onProgress }),
        ),
      ).resolves.toEqual({ ok: true, text: REPLY });
      expect(onProgress.mock.calls.map(([count]) => count)).toEqual([20, REPLY.length]);
    },
  );

  it.each(PROVIDERS)('%s: 출력 토큰 한도로 끝나면 truncated로 실패한다', async (provider) => {
    mockStream(providerStream(provider, ['{"type":"recomm'], true));

    await expect(
      AI_ADAPTERS[provider].streamChat(
        { apiKey: FAKE_KEY, model: MODELS[provider] },
        chatRequest(),
      ),
    ).resolves.toEqual({ ok: false, error: 'truncated' });
  });

  it.each(PROVIDERS)(
    '%s: 공식 엔드포인트로 POST하고, 키는 헤더에만 있고 주소·본문에는 없다',
    async (provider) => {
      const fetchMock = mockStream(providerStream(provider, [REPLY]));

      await AI_ADAPTERS[provider].streamChat(
        { apiKey: FAKE_KEY, model: MODELS[provider] },
        chatRequest(),
      );

      const { url, init } = sentRequest(fetchMock);
      expect(url).toBe(ENDPOINTS[provider]);
      expect(url).not.toContain(FAKE_KEY);
      expect(String(init?.body)).not.toContain(FAKE_KEY);
      expect(init).toMatchObject({ method: 'POST' });
      expect(JSON.stringify(init?.headers)).toContain(FAKE_KEY);
    },
  );

  it('Claude: 시스템 프롬프트·대화·출력 한도를 Messages API 형식으로 보내고 직접 호출 헤더를 붙인다', async () => {
    const fetchMock = mockStream(providerStream('anthropic', [REPLY]));

    await AI_ADAPTERS.anthropic.streamChat(
      { apiKey: FAKE_KEY, model: MODELS.anthropic },
      chatRequest(),
    );

    const { init, body } = sentRequest(fetchMock);
    expect(init?.headers).toMatchObject({
      'x-api-key': FAKE_KEY,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
      'content-type': 'application/json',
    });
    expect(body).toEqual({
      model: MODELS.anthropic,
      max_tokens: 4000,
      system: 'Return JSON only.',
      messages: chatRequest().messages,
      stream: true,
    });
  });

  it('OpenAI: developer 역할·max_completion_tokens·JSON 모드로 보내고 직접 호출 헤더는 없다', async () => {
    const fetchMock = mockStream(providerStream('openai', [REPLY]));

    await AI_ADAPTERS.openai.streamChat({ apiKey: FAKE_KEY, model: MODELS.openai }, chatRequest());

    const { init, body } = sentRequest(fetchMock);
    expect(init?.headers).toEqual({
      Authorization: `Bearer ${FAKE_KEY}`,
      'content-type': 'application/json',
    });
    expect(body).toEqual({
      model: MODELS.openai,
      messages: [{ role: 'developer', content: 'Return JSON only.' }, ...chatRequest().messages],
      max_completion_tokens: 4000,
      response_format: { type: 'json_object' },
      stream: true,
    });
  });

  it('Gemini: systemInstruction·user/model 역할·JSON 응답 설정으로 보내고, 생각(thought) 파트는 버린다', async () => {
    const fetchMock = mockStream([
      `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: '고민 중', thought: true }, { text: REPLY }] }, finishReason: 'STOP' }] })}\n\n`,
    ]);

    await expect(
      AI_ADAPTERS.gemini.streamChat({ apiKey: FAKE_KEY, model: MODELS.gemini }, chatRequest()),
    ).resolves.toEqual({ ok: true, text: REPLY });

    const { init, body } = sentRequest(fetchMock);
    expect(init?.headers).toEqual({
      'x-goog-api-key': FAKE_KEY,
      'content-type': 'application/json',
    });
    expect(body).toEqual({
      systemInstruction: { parts: [{ text: 'Return JSON only.' }] },
      contents: [
        { role: 'user', parts: [{ text: '빵집 홈페이지' }] },
        { role: 'model', parts: [{ text: '{"type":"question","message":"어떤 느낌인가요?"}' }] },
        { role: 'user', parts: [{ text: '따뜻하게' }] },
      ],
      generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 4000 },
    });
  });

  it.each([
    [401, 'invalid-key'],
    [403, 'forbidden'],
    [404, 'model-not-found'],
    [429, 'rate-limited'],
    [529, 'unavailable'],
  ] as const)('HTTP %i 응답은 %s로 실패한다', async (status, expected) => {
    for (const provider of PROVIDERS) {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(JSON.stringify({ error: {} }), { status }),
      );
      await expect(
        AI_ADAPTERS[provider].streamChat(
          { apiKey: FAKE_KEY, model: MODELS[provider] },
          chatRequest(),
        ),
      ).resolves.toEqual({ ok: false, error: expected });
      vi.restoreAllMocks();
    }
  });

  it('Gemini는 400 + API_KEY_INVALID를 키 오류로 분류한다', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ error: { code: 400, details: [{ reason: 'API_KEY_INVALID' }] } }),
        { status: 400 },
      ),
    );

    await expect(
      AI_ADAPTERS.gemini.streamChat({ apiKey: FAKE_KEY, model: MODELS.gemini }, chatRequest()),
    ).resolves.toEqual({ ok: false, error: 'invalid-key' });
  });

  it('Claude 스트림 중간의 overloaded_error 이벤트는 unavailable로 실패한다', async () => {
    mockStream([
      ...providerStream('anthropic', ['{"type":']).slice(0, 3),
      'event: error\ndata: {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}\n\n',
    ]);

    await expect(
      AI_ADAPTERS.anthropic.streamChat(
        { apiKey: FAKE_KEY, model: MODELS.anthropic },
        chatRequest(),
      ),
    ).resolves.toEqual({ ok: false, error: 'unavailable' });
  });

  it('사용자가 중지하면 aborted로 실패한다', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        }),
    );
    const controller = new AbortController();

    const pending = AI_ADAPTERS.openai.streamChat(
      { apiKey: FAKE_KEY, model: MODELS.openai },
      chatRequest({ signal: controller.signal }),
    );
    controller.abort();

    await expect(pending).resolves.toEqual({ ok: false, error: 'aborted' });
  });
});
