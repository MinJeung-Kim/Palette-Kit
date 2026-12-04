import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AIProvider } from '../types/palettekit';
import { AI_ADAPTERS } from './providerAdapters';

// 테스트 전용 가짜 키 (.claude/rules/privacy.md). 실제 공급사는 호출하지 않는다.
const FAKE_KEY = 'sk-test-0000';

const EXPECTED: Record<
  AIProvider,
  { model: string; url: string; headers: Record<string, string> }
> = {
  anthropic: {
    model: 'claude-sonnet-5-5',
    url: 'https://api.anthropic.com/v1/models/claude-sonnet-5-5',
    headers: {
      'x-api-key': FAKE_KEY,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
  },
  openai: {
    model: 'gpt-6.2-sol',
    url: 'https://api.openai.com/v1/models/gpt-6.2-sol',
    headers: { Authorization: `Bearer ${FAKE_KEY}` },
  },
  gemini: {
    model: 'gemini-4-hydrogen',
    url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen',
    headers: { 'x-goog-api-key': FAKE_KEY },
  },
};

const PROVIDERS: AIProvider[] = ['anthropic', 'openai', 'gemini'];

function mockResponse(status: number, body: unknown = {}) {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

describe('공급사 어댑터 연결 확인', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(PROVIDERS)(
    '%s: 공식 모델 조회 엔드포인트로 GET하고, 키는 헤더로만 보낸다',
    async (provider) => {
      const fetchMock = mockResponse(200, { id: EXPECTED[provider].model });

      await expect(
        AI_ADAPTERS[provider].checkConnection({
          apiKey: FAKE_KEY,
          model: EXPECTED[provider].model,
        }),
      ).resolves.toBe('connected');

      const [url, init] = fetchMock.mock.calls[0] ?? [];
      expect(url).toBe(EXPECTED[provider].url);
      expect(String(url)).not.toContain(FAKE_KEY);
      expect(init).toMatchObject({ method: 'GET', headers: EXPECTED[provider].headers });
    },
  );

  it('Anthropic 직접 호출 헤더는 Claude 어댑터만 붙인다', async () => {
    const fetchMock = mockResponse(200);

    for (const provider of PROVIDERS) {
      await AI_ADAPTERS[provider].checkConnection({
        apiKey: FAKE_KEY,
        model: EXPECTED[provider].model,
      });
    }

    const withDirectHeader = fetchMock.mock.calls.filter(([, init]) =>
      JSON.stringify(init?.headers ?? {}).includes('anthropic-dangerous-direct-browser-access'),
    );
    expect(withDirectHeader.map(([url]) => url)).toEqual([EXPECTED.anthropic.url]);
  });

  it.each([
    [401, 'invalid-key'],
    [403, 'forbidden'],
    [404, 'model-not-found'],
    [429, 'rate-limited'],
    [500, 'unavailable'],
    [529, 'unavailable'],
    [418, 'unknown'],
  ] as const)('HTTP %i 응답은 %s로 분류한다', async (status, expected) => {
    for (const provider of PROVIDERS) {
      mockResponse(status);
      await expect(
        AI_ADAPTERS[provider].checkConnection({
          apiKey: FAKE_KEY,
          model: EXPECTED[provider].model,
        }),
      ).resolves.toBe(expected);
      vi.restoreAllMocks();
    }
  });

  it('Gemini는 400 + API_KEY_INVALID를 키 오류로, 다른 400은 unknown으로 분류한다', async () => {
    const gemini = AI_ADAPTERS.gemini;
    const credentials = { apiKey: FAKE_KEY, model: EXPECTED.gemini.model };

    mockResponse(400, {
      error: { code: 400, status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] },
    });
    await expect(gemini.checkConnection(credentials)).resolves.toBe('invalid-key');
    vi.restoreAllMocks();

    mockResponse(400, {
      error: { code: 400, status: 'INVALID_ARGUMENT', details: [{ reason: 'BAD_REQUEST' }] },
    });
    await expect(gemini.checkConnection(credentials)).resolves.toBe('unknown');
  });

  it('연결 자체가 실패하면 network로 분류한다', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(
      AI_ADAPTERS.openai.checkConnection({ apiKey: FAKE_KEY, model: EXPECTED.openai.model }),
    ).resolves.toBe('network');
  });
});
