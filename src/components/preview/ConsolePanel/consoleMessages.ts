// 콘솔 패널 문구. 실행 문서를 만들며 찾은 문제와 막은 링크를 사용자에게 알린다.
import type { RunIssue } from '@/core/runDocument';
import type { ConsoleEntry } from '@/hooks/useRunPreview';

const ISSUE_TEXT: Record<RunIssue['kind'], (issue: RunIssue) => string> = {
  missing: (i) => `찾을 수 없는 파일: ${i.ref} (${i.from})`,
  external: (i) => `외부 리소스는 불러오지 않습니다: ${i.ref} (${i.from})`,
  'bare-import': (i) => `패키지 import는 지원하지 않습니다: ${i.ref} (${i.from})`,
  cycle: (i) => `순환 참조는 지원하지 않습니다: ${i.ref} (${i.from})`,
};

export function entryText(entry: ConsoleEntry): string {
  switch (entry.source) {
    case 'run':
      return entry.text;
    case 'issue':
      return ISSUE_TEXT[entry.issue.kind](entry.issue);
    case 'navigate':
      return entry.reason === 'external'
        ? `외부 링크는 프리뷰에서 열지 않습니다: ${entry.href}`
        : `작업 공간에 없는 페이지입니다: ${entry.href}`;
  }
}

export function entryLevel(entry: ConsoleEntry): 'log' | 'info' | 'warn' | 'error' {
  return entry.source === 'run' ? entry.level : 'warn';
}

export const CONSOLE_HELP =
  '실행 코드는 API 키·앱 화면·외부 네트워크에 닿지 못합니다. 무한 루프로 화면이 멈추면 [자동 갱신]을 끄고 고친 뒤 실행하세요.';
