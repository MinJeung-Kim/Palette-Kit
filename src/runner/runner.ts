// 실행용 페이지 스크립트 (#39, ADR 0010). 앱이 sandbox="allow-scripts"(allow-same-origin 없음)로 열어
// opaque origin에서 돈다. 앱이 넘긴 작업 공간 파일로 실행 문서를 만들어 안쪽 iframe에 그리고,
// 실행 코드의 console·오류·링크 이동을 앱에 알린다. classic 스크립트로 따로 빌드한다.
// 다른 src/ 폴더는 자기 완결 모듈인 core/runDocument·core/runProtocol만 import한다.
import { buildRunDocument, RUN_STYLE_ATTRIBUTE, type RunFile } from '@/core/runDocument';
import {
  CONSOLE_LEVELS,
  type ConsoleLevel,
  RUN_MESSAGE,
  RUN_CODE_MAX,
  RUN_TEXT_MAX,
  type RunRequest,
} from '@/core/runProtocol';

interface ShimConfig {
  messages: { console: string; error: string; navigate: string; styles: string; evaluate: string };
  styleAttribute: string;
  textMax: number;
}

/**
 * 안쪽 문서에 넣는 스크립트. 문자열로 바꿔 넣으므로 바깥 변수를 참조하지 않는다.
 * console·오류를 실행용 페이지에 알리고, 링크 이동은 가로채 앱이 정하게 한다.
 */
function installShim(config: ShimConfig): void {
  const send = (data: Record<string, string>) => parent.postMessage(data, '*');
  const format = (value: unknown): string => {
    if (typeof value === 'string') return value;
    if (value instanceof Error) return value.stack ?? `${value.name}: ${value.message}`;
    try {
      return JSON.stringify(value) ?? String(value);
    } catch {
      return String(value);
    }
  };
  for (const level of ['log', 'info', 'warn', 'error'] as const) {
    const original = console[level].bind(console);
    console[level] = (...args: unknown[]) => {
      send({
        type: config.messages.console,
        level,
        text: args.map(format).join(' ').slice(0, config.textMax),
      });
      original(...args);
    };
  }
  /** 콘솔 입력을 식으로 먼저 실행해 보는 동안 생기는 문법 오류는 알리지 않는다 (문장으로 다시 실행한다) */
  let tryingExpression = false;
  addEventListener('error', (event) => {
    if (tryingExpression && event.error instanceof SyntaxError) return;
    send({ type: config.messages.error, message: String(event.message).slice(0, config.textMax) });
  });
  /**
   * 콘솔 입력 실행. eval 없이 인라인 script로 실행한다 (실행용 페이지 CSP는 인라인만 허용한다).
   * 식이면 결과를 알리고, 식으로 읽히지 않으면 문장으로 실행한다.
   */
  const evaluate = (code: string) => {
    const state: { parsed?: boolean; done?: boolean; value?: unknown } = {};
    const slot = `__pk_eval_${Date.now()}`;
    Object.defineProperty(window, slot, { value: state, configurable: true });
    const run = (source: string) => {
      const script = document.createElement('script');
      script.textContent = source;
      document.documentElement.append(script);
      script.remove();
    };
    tryingExpression = true;
    run(`window.${slot}.parsed=true;window.${slot}.value=(\n${code}\n);window.${slot}.done=true;`);
    tryingExpression = false;
    if (!state.parsed) run(`window.${slot}.parsed=true;\n${code}\n;window.${slot}.done=true;`);
    if (state.done) {
      const text =
        typeof state.value === 'string' ? JSON.stringify(state.value) : format(state.value);
      send({ type: config.messages.console, level: 'log', text: text.slice(0, config.textMax) });
    }
    Reflect.deleteProperty(window, slot);
  };
  addEventListener('unhandledrejection', (event) => {
    send({ type: config.messages.error, message: format(event.reason).slice(0, config.textMax) });
  });
  const blocked = (name: string) => () => {
    console.warn(`${name}()은 프리뷰에서 쓸 수 없습니다`);
    return null;
  };
  window.alert = blocked('alert');
  window.confirm = () => (blocked('confirm')(), false);
  window.prompt = blocked('prompt');
  addEventListener('click', (event) => {
    const target = event.target;
    const anchor = target instanceof Element ? target.closest('a[href]') : null;
    const href = anchor?.getAttribute('href');
    if (!href || href.startsWith('#') || event.defaultPrevented) return;
    event.preventDefault();
    send({ type: config.messages.navigate, href: href.slice(0, config.textMax) });
  });
  addEventListener('message', (event) => {
    const data: unknown = event.data;
    if (event.source !== parent || typeof data !== 'object' || data === null) return;
    if (!('type' in data)) return;
    if (data.type === config.messages.evaluate && 'code' in data && typeof data.code === 'string') {
      evaluate(data.code);
      return;
    }
    if (data.type !== config.messages.styles || !('styles' in data)) return;
    if (!Array.isArray(data.styles)) return;
    for (const style of data.styles) {
      if (typeof style?.path !== 'string' || typeof style?.css !== 'string') continue;
      for (const element of document.querySelectorAll('style')) {
        if (element.getAttribute(config.styleAttribute) === style.path)
          element.textContent = style.css;
      }
    }
  });
}

const SHIM_CONFIG: ShimConfig = {
  messages: {
    console: RUN_MESSAGE.console,
    error: RUN_MESSAGE.error,
    navigate: RUN_MESSAGE.navigate,
    styles: RUN_MESSAGE.styles,
    evaluate: RUN_MESSAGE.evaluate,
  },
  styleAttribute: RUN_STYLE_ATTRIBUTE,
  textMax: RUN_TEXT_MAX,
};

const HEAD_TAG = /<head[^>]*>/i;

function withShim(html: string): string {
  const shim = `<script>(${installShim.toString()})(${JSON.stringify(SHIM_CONFIG)});</script>`;
  return HEAD_TAG.test(html) ? html.replace(HEAD_TAG, (head) => `${head}${shim}`) : shim + html;
}

function isRunRequest(value: unknown): value is RunRequest {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<RunRequest>; // 아래에서 필드마다 형식을 확인한다
  return (
    v.type === RUN_MESSAGE.run &&
    typeof v.runId === 'number' &&
    typeof v.entry === 'string' &&
    typeof v.force === 'boolean' &&
    Array.isArray(v.files) &&
    v.files.every(
      (f) =>
        typeof f?.path === 'string' &&
        typeof f?.content === 'string' &&
        (f?.kind === 'text' || f?.kind === 'image'),
    )
  );
}

function isHello(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    'type' in value &&
    value.type === RUN_MESSAGE.hello
  );
}

/** 콘솔 입력 실행 요청. 글자 수 상한을 넘으면 받지 않는다 */
function isEvaluate(value: unknown): value is { type: string; code: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'type' in value &&
    value.type === RUN_MESSAGE.evaluate &&
    'code' in value &&
    typeof value.code === 'string' &&
    value.code.length <= RUN_CODE_MAX
  );
}

function isConsoleLevel(value: unknown): value is ConsoleLevel {
  return CONSOLE_LEVELS.some((level) => level === value);
}

let frame: HTMLIFrameElement | null = null;
let skeleton: string | null = null;
/** 지금 그려진 문서의 실행 번호. 스타일만 바꾼 실행은 이 번호를 바꾸지 않는다 */
let renderedRunId = -1;

function toApp(data: Record<string, unknown>): void {
  parent.postMessage(data, '*');
}

function render(html: string): void {
  frame?.remove();
  frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.title = '실행 결과';
  frame.srcdoc = withShim(html);
  document.body.append(frame);
}

function run(request: RunRequest): void {
  const files = new Map<string, RunFile>(request.files.map((file) => [file.path, file]));
  const doc = buildRunDocument(request.entry, (path) => files.get(path));
  if (!doc) return;
  const stylesOnly = !request.force && frame !== null && doc.skeleton === skeleton;
  if (stylesOnly) {
    frame?.contentWindow?.postMessage({ type: RUN_MESSAGE.styles, styles: doc.styles }, '*');
  } else {
    skeleton = doc.skeleton;
    renderedRunId = request.runId;
    render(doc.html);
  }
  toApp({
    type: RUN_MESSAGE.report,
    runId: request.runId,
    mode: stylesOnly ? 'styles' : 'render',
    needsBuild: doc.needsBuild,
    issues: doc.issues.map((issue) => ({ ...issue, ref: issue.ref.slice(0, RUN_TEXT_MAX) })),
  });
}

/** 안쪽 문서에서 온 메시지를 형식만 확인해 앱에 넘긴다. 앱이 다시 zod로 검증한다 */
function relay(data: unknown): void {
  if (typeof data !== 'object' || data === null || !('type' in data)) return;
  const text = (value: unknown) => String(value).slice(0, RUN_TEXT_MAX);
  if (data.type === RUN_MESSAGE.console && 'level' in data && isConsoleLevel(data.level)) {
    const body = 'text' in data ? data.text : '';
    toApp({ type: RUN_MESSAGE.console, runId: renderedRunId, level: data.level, text: text(body) });
  } else if (data.type === RUN_MESSAGE.error && 'message' in data) {
    toApp({ type: RUN_MESSAGE.error, runId: renderedRunId, message: text(data.message) });
  } else if (data.type === RUN_MESSAGE.navigate && 'href' in data) {
    toApp({ type: RUN_MESSAGE.navigate, runId: renderedRunId, href: text(data.href) });
  }
}

addEventListener('message', (event) => {
  if (event.source === parent) {
    if (isRunRequest(event.data)) run(event.data);
    else if (isHello(event.data)) toApp({ type: RUN_MESSAGE.ready });
    else if (isEvaluate(event.data)) {
      frame?.contentWindow?.postMessage({ type: RUN_MESSAGE.evaluate, code: event.data.code }, '*');
    }
  } else if (frame !== null && event.source === frame.contentWindow) {
    relay(event.data);
  }
});

toApp({ type: RUN_MESSAGE.ready });
