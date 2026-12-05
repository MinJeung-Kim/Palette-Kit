// 프로젝트 생성 창 안내 문구. 키·요청 사항·AI 응답 원문은 넣지 않는다.
import { STARTER_ZIP_FILE_NAME } from '@/core/templates';
import type { ScaffoldFailure } from '@/hooks/useProjectScaffold';

export const SCAFFOLD_MESSAGES = {
  guide: `설정 파일·기본 화면·색 토큰 파일과 설치 스크립트(setup.sh·setup.bat)를 ${STARTER_ZIP_FILE_NAME}으로 내려받습니다. 앱은 기기에 파일을 직접 쓰지 않습니다.`,
  aiGuide:
    'API 키가 있어 기본 화면과 핵심 컴포넌트 2~3개를 AI가 만듭니다. 색 토큰 파일은 지금 팔레트 그대로 씁니다.',
  requesting: 'AI에 요청하는 중입니다…',
  zipping: 'ZIP을 만드는 중입니다…',
  done: `${STARTER_ZIP_FILE_NAME}을 내려받았습니다. 압축을 풀고 setup.sh(Windows는 setup.bat)를 실행하세요.`,
  error: 'ZIP을 만들지 못했습니다. 다시 시도해 주세요.',
  failedHead: 'AI 파일을 만들지 못했습니다.',
  failedTail: '다시 시도하거나 AI 없이 내려받으세요.',
  rationaleTitle: 'AI 설명',
} as const;

/** 받은 글자 수 진행 문구 */
export function receivingMessage(receivedChars: number): string {
  return `AI 응답을 받는 중입니다 · ${receivedChars.toLocaleString('ko-KR')}자`;
}

export const SCAFFOLD_FAILURE_MESSAGES: Record<ScaffoldFailure, string> = {
  'invalid-key': 'API 키가 올바르지 않습니다. API 키 설정에서 키를 확인해 주세요.',
  forbidden:
    '이 키로는 요청할 권한이 없습니다. 공급사 콘솔에서 키 권한과 결제 상태를 확인해 주세요.',
  'model-not-found': '이 모델을 쓸 수 없습니다. API 키 설정에서 다른 모델을 골라 주세요.',
  'rate-limited': '요청 한도를 넘었습니다. 잠시 기다려 주세요.',
  unavailable: '공급사 서버가 일시적으로 응답하지 않습니다.',
  network: '공급사에 연결하지 못했습니다. 네트워크와 방화벽을 확인해 주세요.',
  timeout: '응답이 너무 오래 걸려 중단했습니다.',
  aborted: '생성을 중지했습니다.',
  truncated: '응답이 길어 중간에 잘렸습니다 (컴포넌트를 줄여 다시 요청해도 잘렸습니다).',
  unknown: '알 수 없는 오류로 응답을 받지 못했습니다.',
  'parse-failed': '응답을 읽지 못했습니다.',
  'invalid-response': '응답 형식이 맞지 않습니다.',
  'unsafe-files': '응답에 허용하지 않은 파일 경로나 외부 패키지 import가 있어 쓰지 않았습니다.',
  'missing-key': '저장된 API 키를 읽지 못했습니다. API 키 설정에서 다시 입력해 주세요.',
};
