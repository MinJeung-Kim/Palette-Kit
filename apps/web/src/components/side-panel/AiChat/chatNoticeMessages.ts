// AI 채팅 안 안내 문구. 키·프롬프트·응답 원문은 넣지 않는다.
import type { ChatNoticeKind } from '@/store/useStudioStore';

export const CHAT_NOTICE_MESSAGES: Record<ChatNoticeKind, string> = {
  'invalid-key': 'API 키가 올바르지 않습니다. 키 설정 창에서 다시 입력해 주세요.',
  forbidden:
    '이 키로는 요청할 권한이 없습니다. 공급사 콘솔에서 키 권한과 결제 상태를 확인해 주세요.',
  'model-not-found': '이 모델을 쓸 수 없습니다. 키 설정 창에서 다른 모델을 골라 주세요.',
  'rate-limited':
    '요청 한도를 넘었습니다. 잠시 후 다시 시도하거나 공급사 콘솔에서 한도를 확인해 주세요.',
  unavailable: '공급사 서버가 일시적으로 응답하지 않습니다. 잠시 후 다시 시도해 주세요.',
  network:
    '공급사에 연결하지 못했습니다. 네트워크, 회사 방화벽, 브라우저 확장 프로그램의 차단을 확인해 주세요.',
  timeout: '응답이 너무 오래 걸려 중단했습니다. 다시 시도해 주세요.',
  aborted: '중지했습니다. 보낸 메시지는 남아 있어요.',
  truncated: '응답이 길어 중간에 잘렸습니다. 다시 시도해 주세요.',
  unknown: '알 수 없는 오류로 응답을 받지 못했습니다. 다시 시도해 주세요.',
  'parse-failed': '응답을 읽지 못했습니다. 다시 시도해 주세요.',
  'invalid-response': '응답 형식이 맞지 않거나 쓸 수 있는 후보가 없습니다. 다시 시도해 주세요.',
  'missing-key': '저장된 API 키를 읽지 못했습니다. 키 설정 창에서 다시 입력해 주세요.',
  'key-cleared': 'API 키를 삭제해 요청을 중단했습니다.',
};

/** 질문 템플릿 (앱이 보여 주는 첫 메시지, AI 호출 없음) */
export const CHAT_TEMPLATE_LINES = [
  '무엇을 만들고 싶으세요? 아래 항목을 참고해 편하게 적어 주세요.',
  '• 무엇: 랜딩페이지 / 대시보드 / 포스터 / 모바일 앱',
  '• 어떤 곳·서비스: 예) 성수동 베이커리 카페',
  '• 느낌: 예) 따뜻한, 빈티지, 아침',
  '• 꼭 쓰거나 피하고 싶은 색: 예) 브랜드색 #8B6B5A, 형광색은 피하기',
] as const;

/** [템플릿 넣기]로 입력란에 채우는 글 */
export const CHAT_TEMPLATE_DRAFT = '무엇: \n어떤 곳·서비스: \n느낌: \n꼭 쓰거나 피할 색: ';
