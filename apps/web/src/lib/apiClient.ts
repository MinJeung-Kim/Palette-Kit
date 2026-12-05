// 같은 출처 API 서버(/api) 클라이언트 (.claude/rules/frontend.md "HTTP").
// 액세스 토큰은 이 모듈의 메모리에만 두고 Authorization 헤더로만 보낸다. 브라우저 저장소·스토어에 넣지 않는다.
// 401이면 리프레시 쿠키로 토큰을 한 번 다시 받아 재시도한다.
import {
  errorResponseSchema,
  sessionResponseSchema,
  type SessionResponse,
} from '@palettekit/contracts';
import type { z } from 'zod';

import { requestJson, type HttpRequest } from './http';

const API_TIMEOUT_MS = 15_000;
const REFRESH_PATH = '/api/auth/refresh';
const HTTP_UNAUTHORIZED = 401;
/** 액세스 토큰이 없거나 만료된 경우의 서버 에러 코드. 비밀번호가 틀린 401(INVALID_CREDENTIALS)과 구분한다 */
const ACCESS_TOKEN_REJECTED = 'UNAUTHORIZED';

/** 실패 사유. http는 서버가 준 에러 코드(형식이 맞지 않으면 null)를 담는다 */
export type ApiFailure =
  | { kind: 'network' | 'timeout' | 'invalid-response' }
  | { kind: 'http'; status: number; code: string | null };

export type ApiResult<T> = { ok: true; data: T } | { ok: false; failure: ApiFailure };

export interface ApiRequest<T> {
  method: HttpRequest['method'];
  path: `/api/${string}`;
  body?: unknown;
  /** 액세스 토큰을 붙이고 401이면 리프레시 후 한 번 재시도한다 */
  auth?: boolean;
  /** 2xx 본문 스키마. 본문이 없는 응답(204)은 `z.null()` */
  schema: z.ZodType<T>;
}

export interface ApiClient {
  request: <T>(request: ApiRequest<T>) => Promise<ApiResult<T>>;
  /** 리프레시 쿠키로 세션을 다시 받는다. 동시에 불려도 서버에는 한 번만 보낸다 */
  refresh: () => Promise<ApiResult<SessionResponse>>;
  /** 로그인·비밀번호 변경 응답의 토큰을 기억한다 */
  setSession: (session: SessionResponse) => void;
  clearSession: () => void;
  hasSession: () => boolean;
}

function errorCodeOf(body: unknown): string | null {
  const parsed = errorResponseSchema.safeParse(body);
  return parsed.success ? parsed.data.error.code : null;
}

/** 토큰 상태를 가진 클라이언트를 만든다. 앱은 아래 apiClient 하나를 쓰고, 테스트는 따로 만든다 */
export function createApiClient(): ApiClient {
  let accessToken: string | null = null;
  // 리프레시 토큰은 쓸 때마다 교체되므로 동시에 두 번 보내면 재사용 탐지로 세션이 모두 끊긴다
  let pendingRefresh: Promise<ApiResult<SessionResponse>> | null = null;

  async function send<T>(request: ApiRequest<T>): Promise<ApiResult<T>> {
    const headers: Record<string, string> = {};
    if (request.body !== undefined) headers['Content-Type'] = 'application/json';
    if (request.auth && accessToken) headers['Authorization'] = `Bearer ${accessToken}`;

    const result = await requestJson({
      method: request.method,
      url: request.path,
      headers,
      body: request.body === undefined ? undefined : JSON.stringify(request.body),
      timeoutMs: API_TIMEOUT_MS,
      withCookies: true,
    });
    if (!result.ok) return { ok: false, failure: { kind: result.reason } };
    if (result.status < 200 || result.status >= 300) {
      return {
        ok: false,
        failure: { kind: 'http', status: result.status, code: errorCodeOf(result.body) },
      };
    }
    const parsed = request.schema.safeParse(result.body);
    return parsed.success
      ? { ok: true, data: parsed.data }
      : { ok: false, failure: { kind: 'invalid-response' } };
  }

  async function refreshOnce(): Promise<ApiResult<SessionResponse>> {
    const result = await send({
      method: 'POST',
      path: REFRESH_PATH,
      schema: sessionResponseSchema,
    });
    accessToken = result.ok ? result.data.accessToken : null;
    return result;
  }

  function refresh(): Promise<ApiResult<SessionResponse>> {
    pendingRefresh ??= refreshOnce().finally(() => {
      pendingRefresh = null;
    });
    return pendingRefresh;
  }

  async function request<T>(req: ApiRequest<T>): Promise<ApiResult<T>> {
    const first = await send(req);
    const expired =
      req.auth === true &&
      !first.ok &&
      first.failure.kind === 'http' &&
      first.failure.status === HTTP_UNAUTHORIZED &&
      first.failure.code === ACCESS_TOKEN_REJECTED;
    // 인증 가드는 본문 복호화보다 먼저 돌아 challenge를 쓰지 않았으므로 같은 본문으로 다시 보낼 수 있다
    if (!expired) return first;
    const renewed = await refresh();
    return renewed.ok ? send(req) : first;
  }

  return {
    request,
    refresh,
    setSession: (session) => {
      accessToken = session.accessToken;
    },
    clearSession: () => {
      accessToken = null;
    },
    hasSession: () => accessToken !== null,
  };
}

export const apiClient = createApiClient();
