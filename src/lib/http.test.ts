import { afterEach, describe, expect, it, vi } from 'vitest';

import { requestJson } from './http';

const REQUEST = {
  method: 'GET',
  url: 'https://api.example.com/v1/models/m',
  headers: { 'x-api-key': 'sk-test-0000' },
  timeoutMs: 1000,
} as const;

describe('requestJson', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('응답 상태와 JSON 본문을 돌려주고, 쿠키·Referer 없이 보낸다', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ id: 'm' }), { status: 200 }));

    await expect(requestJson(REQUEST)).resolves.toEqual({
      ok: true,
      status: 200,
      body: { id: 'm' },
    });
    expect(fetchMock).toHaveBeenCalledWith(
      REQUEST.url,
      expect.objectContaining({
        method: 'GET',
        headers: REQUEST.headers,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
      }),
    );
  });

  it('본문이 JSON이 아니면 body는 null이다', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Bad Gateway', { status: 502 }));

    await expect(requestJson(REQUEST)).resolves.toEqual({ ok: true, status: 502, body: null });
  });

  it('연결에 실패하면 network다', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(requestJson(REQUEST)).resolves.toEqual({ ok: false, reason: 'network' });
  });

  it('시간 제한을 넘기면 요청을 끊고 timeout이다', async () => {
    vi.useFakeTimers();
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        }),
    );

    const pending = requestJson(REQUEST);
    await vi.advanceTimersByTimeAsync(REQUEST.timeoutMs);

    await expect(pending).resolves.toEqual({ ok: false, reason: 'timeout' });
  });
});
