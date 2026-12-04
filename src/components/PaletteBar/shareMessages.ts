import type { SharedLinkOutcome } from '../../hooks/useShareLink';

/** 공유 링크 복사·열기 안내 문구 (docs/requirements.md 흐름 5) */
export const SHARE_COPY_MESSAGES = {
  copied: '공유 링크를 복사했습니다. 카테고리와 색 HEX만 담겨 있습니다.',
  failed: '클립보드에 복사하지 못했습니다. 브라우저의 클립보드 권한을 확인해 주세요.',
} as const;

export const SHARED_LINK_MESSAGES: Record<SharedLinkOutcome, string> = {
  applied: '공유받은 팔레트를 적용했습니다',
  invalid: '공유 링크 형식이 올바르지 않아 기본 팔레트로 시작합니다',
};
