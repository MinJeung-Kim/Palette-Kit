// AI 공급사 어댑터 공통 인터페이스 (docs/architecture/api.md).
// 공급사별 엔드포인트·헤더·응답 형식 차이는 각 어댑터 안에서만 다룬다.
import { type HttpResult, requestEventStream } from '@/lib/http';
import type { SseEvent } from '@/lib/sse';

/** 어댑터에 넘기는 인증 정보. 키는 호출에만 쓰고 보관·로깅하지 않는다. */
export interface AICredentials {
  apiKey: string;
  model: string;
}

/**
 * 연결 테스트 결과.
 * connected: 키·모델 모두 사용 가능 / invalid-key: 키 오류 / forbidden: 키에 권한 없음
 * model-not-found: 키는 맞지만 모델을 쓸 수 없음 / rate-limited: 한도 초과
 * unavailable: 공급사 일시 장애 / network: 연결 실패·CORS 차단 / timeout: 시간 초과 / unknown: 그 밖의 응답
 */
export type ConnectionStatus =
  | 'connected'
  | 'invalid-key'
  | 'forbidden'
  | 'model-not-found'
  | 'rate-limited'
  | 'unavailable'
  | 'network'
  | 'timeout'
  | 'unknown';

/**
 * AI 호출 실패 종류. 연결 테스트의 실패 분류에 더해
 * aborted: 사용자가 중지 / truncated: 출력 토큰 한도로 응답이 잘림
 */
export type AIErrorKind = Exclude<ConnectionStatus, 'connected'> | 'aborted' | 'truncated';

/** 공급사 중립 대화 메시지. 시스템 프롬프트는 따로 넘긴다. */
export interface AIChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatCompletionRequest {
  /** 시스템 프롬프트 (응답 형식·wiki 규칙) */
  system: string;
  /** 오래된 순서의 대화. 마지막은 user 메시지다. */
  messages: AIChatTurn[];
  maxOutputTokens: number;
  timeoutMs: number;
  /** 사용자가 [중지]하면 요청을 끊는다 */
  signal?: AbortSignal;
  /** 지금까지 받은 응답 글자 수 (진행 표시용. 응답 원문은 넘기지 않는다) */
  onProgress?: (receivedChars: number) => void;
}

/** 스트림을 끝까지 받은 응답 텍스트, 또는 실패 종류 */
export type ChatCompletionResult = { ok: true; text: string } | { ok: false; error: AIErrorKind };

export interface AIAdapter {
  /** 토큰을 쓰지 않는 모델 조회 API로 키와 모델이 동작하는지 확인한다 */
  checkConnection(credentials: AICredentials): Promise<ConnectionStatus>;
  /** 여러 턴 대화를 JSON 응답 모드·스트리밍으로 보내고 응답 텍스트를 모은다 */
  streamChat(
    credentials: AICredentials,
    request: ChatCompletionRequest,
  ): Promise<ChatCompletionResult>;
}

/** 연결 테스트 시간 제한 */
export const CONNECTION_TIMEOUT_MS = 15_000;
/** AI 채팅 한 번의 출력 토큰 한도·시간 제한 시작값 (후보 3개 기준, docs/architecture/api.md) */
export const CHAT_MAX_OUTPUT_TOKENS = 4_000;
export const CHAT_TIMEOUT_MS = 60_000;
/** 프로젝트 생성 요청 시작값 (docs/architecture/api.md "프로젝트 생성 요청·처리") */
export const GENERATION_MAX_OUTPUT_TOKENS = 16_000;
export const GENERATION_TIMEOUT_MS = 120_000;

const HTTP_OK_MIN = 200;
const HTTP_OK_MAX = 299;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_SERVER_ERROR_MIN = 500;

/** 2xx가 아닌 응답 상태의 공급사 공통 분류 */
export function classifyHttpStatus(status: number): Exclude<ConnectionStatus, 'connected'> {
  if (status === HTTP_UNAUTHORIZED) return 'invalid-key';
  if (status === HTTP_FORBIDDEN) return 'forbidden';
  if (status === HTTP_NOT_FOUND) return 'model-not-found';
  if (status === HTTP_TOO_MANY_REQUESTS) return 'rate-limited';
  if (status >= HTTP_SERVER_ERROR_MIN) return 'unavailable';
  return 'unknown';
}

function isSuccessStatus(status: number): boolean {
  return status >= HTTP_OK_MIN && status <= HTTP_OK_MAX;
}

/** 공급사 공통 HTTP 상태 분류. 공급사 고유 응답은 각 어댑터가 먼저 처리한다. */
export function classifyConnection(result: HttpResult): ConnectionStatus {
  if (!result.ok) return result.reason;
  return isSuccessStatus(result.status) ? 'connected' : classifyHttpStatus(result.status);
}

/** SSE 이벤트 하나를 해석한 결과. 해당 없는 필드는 비워 둔다. */
export interface StreamEventUpdate {
  /** 이어 붙일 응답 텍스트 조각 */
  text?: string;
  /** 출력 토큰 한도로 끝났음 */
  truncated?: boolean;
  /** 스트림 안에서 알린 오류 */
  error?: AIErrorKind;
}

export interface ChatStreamCall {
  url: string;
  headers: Record<string, string>;
  /** JSON으로 직렬화할 요청 본문 */
  body: unknown;
  request: ChatCompletionRequest;
  /** 공급사 SSE 이벤트 해석 */
  decodeEvent: (event: SseEvent) => StreamEventUpdate;
  /** 2xx가 아닌 응답 분류. 공급사 고유 에러 본문이 있으면 어댑터가 넘긴다. */
  classifyError?: (status: number, body: unknown) => AIErrorKind;
}

/** 어댑터 공통 스트림 실행: 요청 → SSE 해석 → 텍스트 누적 → 결과 분류 */
export async function runChatStream(call: ChatStreamCall): Promise<ChatCompletionResult> {
  let text = '';
  let truncated = false;
  let streamError: AIErrorKind | null = null;

  const result = await requestEventStream({
    url: call.url,
    headers: call.headers,
    body: JSON.stringify(call.body),
    timeoutMs: call.request.timeoutMs,
    signal: call.request.signal,
    onEvent: (event) => {
      const update = call.decodeEvent(event);
      if (update.text) {
        text += update.text;
        call.request.onProgress?.(text.length);
      }
      if (update.truncated) truncated = true;
      if (update.error) streamError ??= update.error;
    },
  });

  if (!result.ok) return { ok: false, error: result.reason };
  if (!isSuccessStatus(result.status)) {
    const classify = call.classifyError ?? classifyHttpStatus;
    return { ok: false, error: classify(result.status, result.body) };
  }
  if (streamError) return { ok: false, error: streamError };
  if (truncated) return { ok: false, error: 'truncated' };
  return { ok: true, text };
}

/** JSON 문자열을 읽는다 (SSE data, 추출한 응답). JSON이 아니면 undefined */
export function parseJsonText(data: string): unknown {
  try {
    const value: unknown = JSON.parse(data);
    return value;
  } catch {
    return undefined;
  }
}

/**
 * 안전 JSON 추출: 코드 펜스·앞뒤 문장을 버리고 첫 `{`부터 마지막 `}`까지만 파싱한다.
 * 객체를 찾지 못하거나 파싱에 실패하면 undefined.
 */
export function extractJsonObject(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) return undefined;
  return parseJsonText(text.slice(start, end + 1));
}
