// 실행용 페이지 HTML과 CSP (#39, ADR 0010, docs/architecture/infrastructure.md "실행용 페이지 CSP").
// vite.config.ts가 이 값으로 runner.html을 만들고, 미리 보기 서버에서 같은 CSP 헤더를 붙인다.

/** 실행용 페이지 경로 (앱 출처 기준) */
export const RUNNER_PAGE_PATH = '/runner.html';
export const RUNNER_SCRIPT_PATH = '/runner.js';

/**
 * 실행용 경로 전용 CSP. opaque origin 안에서만 인라인·data:를 허용하고 외부 요청은 모두 막는다.
 * frame-ancestors는 meta로는 동작하지 않아 헤더로만 건다.
 */
export const RUNNER_CSP_DIRECTIVES = [
  "default-src 'none'",
  "script-src 'self' 'unsafe-inline' data:",
  "style-src 'unsafe-inline'",
  'img-src data:',
  'font-src data:',
  'media-src data:',
  "connect-src 'none'",
  "frame-src 'self' about:",
  "form-action 'none'",
  "base-uri 'none'",
  "object-src 'none'",
] as const;

export const RUNNER_CSP_HEADER = [...RUNNER_CSP_DIRECTIVES, "frame-ancestors 'self'"].join('; ');

/** 실행용 페이지 HTML. 스크립트는 classic이어야 한다 (opaque origin의 module 스크립트는 CORS로 막힌다) */
export function runnerHtml(): string {
  return [
    '<!doctype html>',
    '<html lang="ko">',
    '<head>',
    '<meta charset="utf-8" />',
    `<meta http-equiv="Content-Security-Policy" content="${RUNNER_CSP_DIRECTIVES.join('; ')}" />`,
    '<title>PaletteKit 실행</title>',
    '<style>html,body{margin:0;height:100%;background:#fff}iframe{display:block;width:100%;height:100%;border:0}</style>',
    '</head>',
    '<body>',
    `<script src="${RUNNER_SCRIPT_PATH}"></script>`,
    '</body>',
    '</html>',
    '',
  ].join('\n');
}
