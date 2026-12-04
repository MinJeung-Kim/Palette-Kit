import { afterEach, describe, expect, it, vi } from 'vitest';

import { requestEventStream, requestJson } from './http';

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

const encoder = new TextEncoder();

function streamResponse(chunks: string[]): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

/** abort 신호가 올 때까지 끝나지 않는 fetch */
function hangingFetch() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(new DOMException('aborted', 'AbortError')),
        );
      }),
  );
}

describe('requestEventStream', () => {
  const STREAM_REQUEST = {
    url: 'https://api.example.com/v1/messages',
    headers: { 'x-api-key': 'sk-test-0000', 'content-type': 'application/json' },
    body: '{"stream":true}',
    timeoutMs: 1000,
  };

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('쿠키·Referer 없이 POST하고, 청크로 나뉜 SSE 이벤트를 순서대로 넘긴다', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(streamResponse(['data: {"n":1}\n', '\ndata: {"n', '":2}\n\n']));
    const onEvent = vi.fn();

    await expect(requestEventStream({ ...STREAM_REQUEST, onEvent })).resolves.toEqual({
      ok: true,
      status: 200,
      body: null,
    });
    expect(onEvent.mock.calls.map(([event]) => event)).toEqual([
      { event: null, data: '{"n":1}' },
      { event: null, data: '{"n":2}' },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      STREAM_REQUEST.url,
      expect.objectContaining({
        method: 'POST',
        body: STREAM_REQUEST.body,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
      }),
    );
  });

  it('한글 등 여러 바이트 글자가 청크 경계에서 잘려도 깨지지 않는다', async () => {
    const bytes = encoder.encode('data: 배색\n\n');
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, 8));
        controller.enqueue(bytes.slice(8));
        controller.close();
      },
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body, { status: 200 }));
    const onEvent = vi.fn();

    await requestEventStream({ ...STREAM_REQUEST, onEvent });

    expect(onEvent).toHaveBeenCalledWith({ event: null, data: '배색' });
  });

  it('2xx가 아니면 스트림을 읽지 않고 상태와 JSON 에러 본문을 돌려준다', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: { type: 'authentication_error' } }), { status: 401 }),
    );
    const onEvent = vi.fn();

    await expect(requestEventStream({ ...STREAM_REQUEST, onEvent })).resolves.toEqual({
      ok: true,
      status: 401,
      body: { error: { type: 'authentication_error' } },
    });
    expect(onEvent).not.toHaveBeenCalled();
  });

  it('사용자가 중지하면 요청을 끊고 aborted다', async () => {
    hangingFetch();
    const controller = new AbortController();

    const pending = requestEventStream({
      ...STREAM_REQUEST,
      signal: controller.signal,
      onEvent: vi.fn(),
    });
    controller.abort();

    await expect(pending).resolves.toEqual({ ok: false, reason: 'aborted' });
  });

  it('이미 중지된 신호면 요청을 보내지 않는다', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    const controller = new AbortController();
    controller.abort();

    await expect(
      requestEventStream({ ...STREAM_REQUEST, signal: controller.signal, onEvent: vi.fn() }),
    ).resolves.toEqual({ ok: false, reason: 'aborted' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('시간 제한을 넘기면 timeout, 연결에 실패하면 network다', async () => {
    vi.useFakeTimers();
    hangingFetch();
    const pending = requestEventStream({ ...STREAM_REQUEST, onEvent: vi.fn() });
    await vi.advanceTimersByTimeAsync(STREAM_REQUEST.timeoutMs);
    await expect(pending).resolves.toEqual({ ok: false, reason: 'timeout' });

    vi.restoreAllMocks();
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(requestEventStream({ ...STREAM_REQUEST, onEvent: vi.fn() })).resolves.toEqual({
      ok: false,
      reason: 'network',
    });
  });
});
