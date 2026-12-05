// 감사 로그 저장소 계약 (docs/architecture/data.md "AuditLog").
// 추가만 한다. 키·비밀번호·토큰·프롬프트는 넣지 않고, 접속 정보는 IP 앞부분만 넣는다.

/** 감사 로그 이벤트 목록 */
export const AUDIT_EVENTS = {
  signup: 'signup',
  loginSuccess: 'login.success',
  loginFailure: 'login.failure',
  logout: 'logout',
  tokenReuse: 'token.reuse',
  passwordChange: 'password.change',
  accountDelete: 'account.delete',
} as const;

export type AuditEvent = (typeof AUDIT_EVENTS)[keyof typeof AUDIT_EVENTS];

const AUDIT_EVENT_VALUES: readonly string[] = Object.values(AUDIT_EVENTS);

/** DB에서 읽은 문자열이 알려진 이벤트인지 확인한다 */
export function isAuditEvent(value: string): value is AuditEvent {
  return AUDIT_EVENT_VALUES.includes(value);
}

export interface AuditEntry {
  event: AuditEvent;
  /** 행위자 회원. 로그인 실패·탈퇴 후에는 null */
  userId: string | null;
  /** 로그인 실패 때 입력한 이메일의 SHA-256 */
  emailHash?: string | null;
  /** IP 앞부분 (IPv4 /24, IPv6 /48) */
  ipPrefix?: string | null;
  targetId?: string | null;
}

export interface AuditLogRecord extends Required<AuditEntry> {
  createdAt: Date;
}

export interface AuditLogRepository {
  record(entry: AuditEntry): Promise<void>;
  /** 테스트·점검용 조회. 회원 화면에는 쓰지 않는다 */
  listForUser(userId: string): Promise<AuditLogRecord[]>;
  /** 회원 탈퇴 때 기록은 남기고 회원 연결만 끊는다 */
  detachUser(userId: string): Promise<void>;
}
