// AI 공급사 어댑터 공통 인터페이스 (docs/architecture/api.md).
// 공급사별 엔드포인트·헤더·응답 형식 차이는 각 어댑터 안에서만 다룬다.
import type { HttpResult } from '../lib/http';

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

export interface AIAdapter {
  /** 토큰을 쓰지 않는 모델 조회 API로 키와 모델이 동작하는지 확인한다 */
  checkConnection(credentials: AICredentials): Promise<ConnectionStatus>;
}

/** 연결 테스트 시간 제한 */
export const CONNECTION_TIMEOUT_MS = 15_000;

const HTTP_OK_MIN = 200;
const HTTP_OK_MAX = 299;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_SERVER_ERROR_MIN = 500;

/** 공급사 공통 HTTP 상태 분류. 공급사 고유 응답은 각 어댑터가 먼저 처리한다. */
export function classifyConnection(result: HttpResult): ConnectionStatus {
  if (!result.ok) return result.reason;
  const { status } = result;
  if (status >= HTTP_OK_MIN && status <= HTTP_OK_MAX) return 'connected';
  if (status === HTTP_UNAUTHORIZED) return 'invalid-key';
  if (status === HTTP_FORBIDDEN) return 'forbidden';
  if (status === HTTP_NOT_FOUND) return 'model-not-found';
  if (status === HTTP_TOO_MANY_REQUESTS) return 'rate-limited';
  if (status >= HTTP_SERVER_ERROR_MIN) return 'unavailable';
  return 'unknown';
}
