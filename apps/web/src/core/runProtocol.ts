// 앱 ↔ 실행용 페이지(opaque origin) 메시지 형식 (#39, docs/architecture/api.md "실행용 페이지 메시지").
// 실행용 페이지 번들에도 들어가므로 다른 모듈을 import하지 않는 자기 완결 모듈로 둔다.
// 받는 쪽은 모두 신뢰하지 않는 입력으로 검증한다 (앱은 core/runMessages.ts의 zod 스키마).

export const RUN_MESSAGE = {
  ready: 'pk:ready',
  /** 앱 → 실행용: 준비됐는지 묻는다. 준비 알림을 놓쳤을 때(앱이 듣기 전에 보냄) 다시 받는다 */
  hello: 'pk:hello',
  run: 'pk:run',
  report: 'pk:report',
  console: 'pk:console',
  error: 'pk:error',
  navigate: 'pk:navigate',
  styles: 'pk:styles',
  /** 앱 → 실행용 → 안쪽 문서: 콘솔 입력줄에 적은 JS를 실행한다 (샌드박스 안에서만) */
  evaluate: 'pk:eval',
} as const;

/** 콘솔 입력 한 번의 글자 상한 */
export const RUN_CODE_MAX = 10_000;

export const CONSOLE_LEVELS = ['log', 'info', 'warn', 'error'] as const;
export type ConsoleLevel = (typeof CONSOLE_LEVELS)[number];

export const RUN_ISSUE_KINDS = ['missing', 'external', 'bare-import', 'cycle'] as const;

/** 콘솔 한 줄·오류 메시지 글자 상한 */
export const RUN_TEXT_MAX = 2000;

export interface RunRequestFile {
  path: string;
  kind: 'text' | 'image';
  content: string;
}

/** 앱 → 실행용: 작업 공간 파일과 실행할 HTML. force면 스타일만 바뀌었어도 처음부터 다시 실행한다 */
export interface RunRequest {
  type: typeof RUN_MESSAGE.run;
  runId: number;
  entry: string;
  files: RunRequestFile[];
  force: boolean;
}
