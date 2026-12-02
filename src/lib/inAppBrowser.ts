// 인앱 브라우저 감지. 안내 배너 표시에만 쓰고, 기능 지원 여부 판단에는 쓰지 않는다 (.claude/rules/frontend.md).
export type InAppBrowser = 'kakaotalk' | 'line' | 'instagram' | 'facebook' | 'naver';

const PATTERNS: readonly [InAppBrowser, RegExp][] = [
  ['kakaotalk', /KAKAOTALK/i],
  ['line', /\bLine\//],
  ['instagram', /Instagram/i],
  ['facebook', /FBAN|FBAV/],
  ['naver', /NAVER\(inapp/i],
];

export const IN_APP_BROWSER_LABELS: Record<InAppBrowser, string> = {
  kakaotalk: '카카오톡',
  line: '라인',
  instagram: '인스타그램',
  facebook: '페이스북',
  naver: '네이버 앱',
};

export function detectInAppBrowser(userAgent: string): InAppBrowser | null {
  const match = PATTERNS.find(([, pattern]) => pattern.test(userAgent));
  return match ? match[0] : null;
}
