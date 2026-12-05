import { PASSWORD_MIN_LENGTH } from '@palettekit/contracts';

import type { AccountFailure } from '@/hooks/useAccount';

/** 비밀번호 정책 안내 (packages/contracts의 newPasswordSchema와 같은 규칙) */
export const PASSWORD_POLICY = `${PASSWORD_MIN_LENGTH}자 이상, 흔한 비밀번호 불가`;

/** 계정 작업 실패 안내. 로그인 실패는 계정이 있는지 알리지 않도록 한 문구로 묶는다 */
export const ACCOUNT_ERROR_MESSAGES: Record<AccountFailure, string> = {
  'invalid-email': '이메일 형식이 올바르지 않습니다.',
  'weak-password': `비밀번호는 ${PASSWORD_MIN_LENGTH}자 이상(한글은 24자 이하)이어야 하고, 흔하거나 추측하기 쉬운 비밀번호는 쓸 수 없습니다.`,
  'password-mismatch': '비밀번호 확인이 일치하지 않습니다.',
  'missing-input': '비밀번호를 입력해 주세요.',
  'invalid-credentials': '이메일 또는 비밀번호가 맞지 않습니다.',
  'email-taken': '이미 가입된 이메일입니다. 로그인해 주세요.',
  'session-expired': '로그인이 만료되었습니다. 다시 로그인해 주세요.',
  'rate-limited': '시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.',
  network: '서버에 연결하지 못했습니다. 네트워크를 확인하고 다시 시도해 주세요.',
  'crypto-unavailable':
    '이 접속에서는 비밀번호를 암호화할 수 없습니다. HTTPS 주소로 접속해 주세요.',
  server: '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.',
};
