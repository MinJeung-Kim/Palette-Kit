import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SessionResponse } from '@palettekit/contracts';
import { z } from 'zod';

import { createApiClient } from './apiClient';

const USER = { id: 'u-1', email: 'user@example.com', createdAt: '2026-01-01T00:00:00.000Z' };

function session(accessToken: string): SessionResponse {
  return { accessToken, tokenType: 'Bearer', expiresIn: 900, user: USER };
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

function errorBody(code: string) {
  return { error: { code, message: 'test' } };
}

const ME = {
  method: 'GET',
  path: '/api/auth/me',
  auth: true,
  schema: z.object({ user: z.unknown() }),
} as const;

function authHeaderOf(call: unknown[] | undefined): string | undefined {
  const init: unknown = call?.[1];
  if (typeof init !== 'object' || init === null || !('headers' in init)) return undefined;
  const headers: unknown = init.headers;
  if (typeof headers !== 'object' || headers === null || !('Authorization' in headers))
    return undefined;
  return String(headers.Authorization);
}

describe('createApiClient', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('토큰을 Authorization 헤더로 보내고, 같은 출처 쿠키를 함께 보낸다', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(200, { user: USER }));
    const client = createApiClient();
    client.setSession(session('token-a'));

    await expect(client.request(ME)).resolves.toEqual({ ok: true, data: { user: USER } });
    expect(authHeaderOf(fetchMock.mock.calls[0])).toBe('Bearer token-a');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/me',
      expect.objectContaining({ credentials: 'same-origin' }),
    );
  });

  it('액세스 토큰이 만료되면 리프레시 후 새 토큰으로 한 번 다시 보낸다', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json(401, errorBody('UNAUTHORIZED')))
      .mockResolvedValueOnce(json(200, session('token-b')))
      .mockResolvedValueOnce(json(200, { user: USER }));
    const client = createApiClient();
    client.setSession(session('token-a'));

    const result = await client.request(ME);

    expect(result.ok).toBe(true);
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/auth/refresh');
    expect(authHeaderOf(fetchMock.mock.calls[2])).toBe('Bearer token-b');
  });

  it('리프레시도 실패하면 처음 401을 돌려주고 토큰을 버린다', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json(401, errorBody('UNAUTHORIZED')))
      .mockResolvedValueOnce(json(401, errorBody('INVALID_REFRESH_TOKEN')));
    const client = createApiClient();
    client.setSession(session('token-a'));

    await expect(client.request(ME)).resolves.toEqual({
      ok: false,
      failure: { kind: 'http', status: 401, code: 'UNAUTHORIZED' },
    });
    expect(client.hasSession()).toBe(false);
  });

  it('비밀번호가 틀린 401은 리프레시하지 않는다 (봉투의 challenge는 이미 쓰였다)', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(json(401, errorBody('INVALID_CREDENTIALS')));
    const client = createApiClient();

    const result = await client.request({ ...ME, method: 'POST', body: {} });

    expect(result).toEqual({
      ok: false,
      failure: { kind: 'http', status: 401, code: 'INVALID_CREDENTIALS' },
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('동시에 리프레시해도 서버에는 한 번만 보낸다 (교체형 토큰 재사용 탐지 방지)', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(json(200, session('token-b')));
    const client = createApiClient();

    await Promise.all([client.refresh(), client.refresh()]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(client.hasSession()).toBe(true);
  });

  it('응답이 계약 스키마와 다르면 invalid-response로 막는다', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(200, { accessToken: 1 }));

    await expect(createApiClient().refresh()).resolves.toEqual({
      ok: false,
      failure: { kind: 'invalid-response' },
    });
  });

  it('연결하지 못하면 network로 알린다', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(createApiClient().request(ME)).resolves.toEqual({
      ok: false,
      failure: { kind: 'network' },
    });
  });
});
