// 브라우저 fetch 래퍼. 외부 요청은 이 모듈로만 보낸다 (.claude/rules/frontend.md).
// 요청·응답 본문과 헤더(API 키)를 로그에 남기지 않는다. 쿠키·Referer는 보내지 않는다.

export interface HttpRequest {
  method: 'GET' | 'POST';
  url: string;
  headers: Record<string, string>;
  body?: string;
  timeoutMs: number;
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
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
    });
    return { ok: true, status: response.status, body: await readJsonBody(response) };
  } catch {
    // 연결 실패·CORS 차단은 브라우저가 사유를 알려 주지 않으므로 network로 묶는다
    return { ok: false, reason: timedOut ? 'timeout' : 'network' };
  } finally {
    clearTimeout(timer);
  }
}
