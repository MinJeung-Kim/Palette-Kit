// 연결 테스트 결과 문구. 설정 창(자세한 안내)과 헤더(짧은 표시)가 함께 쓴다.
import type { ConnectionTestResult } from '../../hooks/useApiKey';

export interface ConnectionMessage {
  text: string;
  /** 키·모델을 쓸 수 있으면 true */
  ok: boolean;
}

export const CONNECTION_MESSAGES: Record<ConnectionTestResult, ConnectionMessage> = {
  connected: { text: '연결되었습니다. 이 키로 선택한 모델을 쓸 수 있습니다.', ok: true },
  'invalid-key': { text: 'API 키가 올바르지 않습니다. 키를 다시 확인해 주세요.', ok: false },
  forbidden: {
    text: '이 키로는 요청할 권한이 없습니다. 공급사 콘솔에서 키 권한과 결제 상태를 확인해 주세요.',
    ok: false,
  },
  'model-not-found': {
    text: '키는 맞지만 이 모델을 쓸 수 없습니다. 다른 모델을 골라 주세요.',
    ok: false,
  },
  'rate-limited': {
    text: '요청 한도를 넘었습니다. 잠시 후 다시 시도하거나 공급사 콘솔에서 한도를 확인해 주세요.',
    ok: false,
  },
  unavailable: {
    text: '공급사 서버가 일시적으로 응답하지 않습니다. 잠시 후 다시 시도해 주세요.',
    ok: false,
  },
  network: {
    text: '공급사에 연결하지 못했습니다. 네트워크, 회사 방화벽, 브라우저 확장 프로그램의 차단을 확인해 주세요.',
    ok: false,
  },
  timeout: { text: '응답이 늦어 확인을 멈췄습니다. 잠시 후 다시 시도해 주세요.', ok: false },
  unknown: { text: '연결을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.', ok: false },
  'missing-key': { text: '확인할 API 키를 입력해 주세요.', ok: false },
  'invalid-format': {
    text: 'API 키 형식이 올바르지 않습니다. 공백 없이 붙여 넣어 주세요.',
    ok: false,
  },
};

/** 헤더에 붙이는 짧은 표시 */
export function connectionBadge(result: ConnectionTestResult): string {
  return CONNECTION_MESSAGES[result].ok ? '연결됨' : '연결 실패';
}
