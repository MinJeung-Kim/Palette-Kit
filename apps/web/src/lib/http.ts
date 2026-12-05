// 브라우저 fetch 래퍼. 외부 요청은 이 모듈로만 보낸다 (.claude/rules/frontend.md).
// 요청·응답 본문과 헤더(API 키·토큰)를 로그에 남기지 않는다. Referer는 보내지 않는다.
// 쿠키는 기본으로 보내지 않고, 같은 출처 API(리프레시 쿠키)만 `withCookies`로 보낸다.
import { createSseParser, type SseEvent } from './sse';

export interface HttpRequest {
  method: 'GET' | 'POST' | 'DELETE';
  url: string;
  headers: Record<string, string>;
  body?: string;
  timeoutMs: number;
  /** 같은 출처 API 요청이면 true (httpOnly 리프레시 쿠키를 보내고 받는다) */
  withCookies?: boolean;
}

/** 응답을 받았으면 상태 코드와 JSON 본문(JSON이 아니면 null), 받지 못했으면 사유를 돌려준다 */
export type HttpResult =
  { ok: true; status: number; body: unknown } | { ok: false; reason: 'network' | 'timeout' };

async function readJsonBody(response: Response): Promise<unknown> {
  try {
    const body: unknown = await response.json();
    return body;
  } catch {
    return null;
  }
}

const SAFE_FETCH_OPTIONS = {
  credentials: 'omit',
  referrerPolicy: 'no-referrer',
  cache: 'no-store',
} as const satisfies RequestInit;

export async function requestJson(request: HttpRequest): Promise<HttpResult> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, request.timeoutMs);

  try {
    const response = await fetch(request.url, {
      method: request.method,
      headers: request.headers,
      body: request.body,
      signal: controller.signal,
      ...SAFE_FETCH_OPTIONS,
      credentials: request.withCookies ? 'same-origin' : 'omit',
    });
    return { ok: true, status: response.status, body: await readJsonBody(response) };
  } catch {
    // 연결 실패·CORS 차단은 브라우저가 사유를 알려 주지 않으므로 network로 묶는다
    return { ok: false, reason: timedOut ? 'timeout' : 'network' };
  } finally {
    clearTimeout(timer);
  }
}

export interface HttpStreamRequest {
  url: string;
  headers: Record<string, string>;
  body: string;
  /** 응답 시작부터 스트림 끝까지 전체 시간 제한 */
  timeoutMs: number;
  /** 사용자가 중지하면 요청을 끊는다 */
  signal?: AbortSignal;
  /** 2xx 응답의 SSE 이벤트를 받을 때마다 부른다 */
  onEvent: (event: SseEvent) => void;
}

/**
 * 응답을 받았으면 상태 코드를 돌려준다. 2xx는 스트림을 끝까지 읽은 뒤 body가 null이고,
 * 그 밖의 상태는 JSON 에러 본문(JSON이 아니면 null)을 담는다.
 * 받지 못했거나 스트림이 중간에 끊기면 사유를 돌려준다.
 */
export type HttpStreamResult =
  | { ok: true; status: number; body: unknown }
  | { ok: false; reason: 'network' | 'timeout' | 'aborted' };

async function readEventStream(response: Response, onEvent: (event: SseEvent) => void) {
  const parser = createSseParser(onEvent);
  const reader = response.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parser.push(decoder.decode(value, { stream: true }));
  }
  parser.push(decoder.decode());
  parser.end();
}

/** SSE 스트림 POST. 요청·응답 본문을 로그에 남기지 않는다. */
export async function requestEventStream(request: HttpStreamRequest): Promise<HttpStreamResult> {
  if (request.signal?.aborted) return { ok: false, reason: 'aborted' };
  const controller = new AbortController();
  let reason: 'timeout' | 'aborted' | null = null;
  const stop = (cause: 'timeout' | 'aborted') => {
    reason ??= cause;
    controller.abort();
  };
  const onUserAbort = () => stop('aborted');
  const timer = setTimeout(() => stop('timeout'), request.timeoutMs);
  request.signal?.addEventListener('abort', onUserAbort);

  try {
    const response = await fetch(request.url, {
      method: 'POST',
      headers: request.headers,
      body: request.body,
      signal: controller.signal,
      ...SAFE_FETCH_OPTIONS,
    });
    if (!response.ok) {
      return { ok: true, status: response.status, body: await readJsonBody(response) };
    }
    await readEventStream(response, request.onEvent);
    return { ok: true, status: response.status, body: null };
  } catch {
    return { ok: false, reason: reason ?? 'network' };
  } finally {
    clearTimeout(timer);
    request.signal?.removeEventListener('abort', onUserAbort);
  }
}
