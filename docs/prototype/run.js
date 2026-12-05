// 7. 실행형 프리뷰 프로토타입 (#39). 가짜 데이터만 쓰고 네트워크 요청을 하지 않는다.
// 실제 앱은 opaque origin 실행용 페이지(runner.html)에 postMessage로 작업 공간 파일을 넘기고, 실행용 페이지가 문서를 만든다.
// 프로토타입은 파일로 바로 열 수 있게 sandbox="allow-scripts" iframe의 srcdoc으로 같은 흐름을 흉내 낸다.
'use strict';

const $ = (id) => document.getElementById(id);

const PALETTES = [
  { bg: '#F5F7FA', surface: '#FCFCFD', primary: '#3B82F6', accent: '#F6AF3B', text: '#0F172A', muted: '#5B677B', onPrimary: '#0F172A' },
  { bg: '#FFF6D6', surface: '#FFFFFF', primary: '#9C4521', accent: '#E77B2F', text: '#0F172A', muted: '#6B5B4E', onPrimary: '#FFFFFF' },
];
let paletteIndex = 0;

function tokensCss(p) {
  return [
    ':root {',
    `  --pk-bg: ${p.bg};`,
    `  --pk-surface: ${p.surface};`,
    `  --pk-primary: ${p.primary};`,
    `  --pk-accent: ${p.accent};`,
    `  --pk-text: ${p.text};`,
    `  --pk-text-muted: ${p.muted};`,
    `  --pk-on-primary: ${p.onPrimary};`,
    '}',
    '',
  ].join('\n');
}

const LANDING = `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <title>랜딩페이지</title>
  <link rel="stylesheet" href="../tokens.css" />
  <link rel="stylesheet" href="wireframe.css" />
</head>
<body class="pk-landing">
  <header class="gnb">
    <a class="logo" href="#top">Brand</a>
    <a class="cta" href="#start">시작하기</a>
  </header>
  <section class="hero">
    <h1>팀의 색을 한 번에</h1>
    <p>60-30-10 배색으로 만든 히어로 섹션 예시</p>
    <button class="btn" id="count" type="button">무료로 시작 (0)</button>
  </section>
  <section class="features">
    <article>피처 카드 1</article>
    <article>피처 카드 2</article>
    <article>피처 카드 3</article>
  </section>
  <p><a href="about.html">소개 페이지 →</a> · <a href="https://example.com">외부 링크</a></p>
  <script type="module" src="../main.js"></script>
</body>
</html>
`;

const ABOUT = `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <title>소개</title>
  <link rel="stylesheet" href="../tokens.css" />
  <link rel="stylesheet" href="wireframe.css" />
</head>
<body>
  <section class="hero">
    <h1>소개</h1>
    <p>작업 공간 HTML 사이 링크는 프리뷰 안에서 이동합니다.</p>
    <a href="landing.html">← 랜딩으로</a>
  </section>
  <script>console.log('about.html 실행');</script>
</body>
</html>
`;

const WIREFRAME_CSS = `body { margin: 0; padding: 16px; background: var(--pk-bg); color: var(--pk-text); font-family: system-ui, sans-serif; }
.gnb { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; border-radius: 8px; background: var(--pk-surface); }
.logo { color: var(--pk-primary); font-weight: 700; text-decoration: none; }
.cta { padding: 6px 12px; border-radius: 6px; background: var(--pk-accent); color: var(--pk-text); font-weight: 700; text-decoration: none; }
.hero { padding: 24px 0; }
.hero h1 { margin: 0 0 8px; font-size: 28px; }
.hero p { margin: 0 0 12px; color: var(--pk-text-muted); }
.btn { padding: 10px 16px; border: 0; border-radius: 8px; background: var(--pk-primary); color: var(--pk-on-primary); font: inherit; font-weight: 700; cursor: pointer; }
.features { display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); }
.features article { padding: 14px; border-radius: 8px; background: var(--pk-surface); color: var(--pk-text-muted); }
`;

const MAIN_JS = `import { label } from './util.js';

let count = 0;
const button = document.getElementById('count');
button?.addEventListener('click', () => {
  count += 1;
  button.textContent = label(count);
  console.log('버튼 클릭', count);
});
console.log('main.js 실행');
`;

const UTIL_JS = `export function label(count) {
  return \`무료로 시작 (\${count})\`;
}
`;

const SCSS = `// 빌드가 필요한 파일 (Sass)
$primary: #3B82F6;
.btn { background: $primary; }
`;

function initialFiles() {
  return new Map([
    ['preview/landing.html', LANDING],
    ['preview/about.html', ABOUT],
    ['preview/wireframe.css', WIREFRAME_CSS],
    ['tokens.css', tokensCss(PALETTES[paletteIndex])],
    ['main.js', MAIN_JS],
    ['util.js', UTIL_JS],
    ['_palette.scss', SCSS],
  ]);
}

let files = initialFiles();
const state = {
  editing: 'preview/landing.html',
  page: 'preview/landing.html',
  history: ['preview/landing.html'],
  historyIndex: 0,
  runId: 0,
  pending: false,
  /** 지금 실행 문서가 인라인한 CSS 경로 (스타일만 교체할지 판단) */
  styles: new Set(),
  timer: 0,
};

// ── 경로 ──────────────────────────────────────────
function resolvePath(from, href) {
  if (/^[a-z]+:/i.test(href) || href.startsWith('//')) return null;
  const base = href.startsWith('/') ? [] : from.split('/').slice(0, -1);
  for (const part of href.replace(/^\//, '').split(/[?#]/)[0].split('/')) {
    if (part === '..') base.pop();
    else if (part !== '.' && part !== '') base.push(part);
  }
  return base.join('/');
}

const NEEDS_BUILD = /\.(scss|sass|ts|tsx|jsx)$/;

// ── 실행 문서 만들기 (실제 앱에서는 core/runDocument.ts) ─────────
function dataUrl(text, type) {
  return `data:${type};charset=utf-8,${encodeURIComponent(text)}`;
}

function moduleUrl(path, warnings, seen = new Set()) {
  if (seen.has(path)) {
    warnings.push(`순환 import는 지원하지 않습니다: ${path}`);
    return dataUrl('', 'text/javascript');
  }
  seen.add(path);
  const source = files.get(path) ?? '';
  const rewritten = source.replace(/(from\s*|import\s*\(\s*|import\s+)(['"])([^'"]+)\2/g, (all, head, quote, spec) => {
    if (!spec.startsWith('.') && !spec.startsWith('/')) return all;
    const target = resolvePath(path, spec);
    if (!target || !files.has(target)) {
      warnings.push(`찾을 수 없는 파일: ${spec} (${path})`);
      return all;
    }
    return `${head}${quote}${moduleUrl(target, warnings, new Set(seen))}${quote}`;
  });
  return dataUrl(rewritten, 'text/javascript');
}

const SHIM = `<script>
(() => {
  const send = (data) => parent.postMessage(Object.assign({ runId: RUN_ID }, data), '*');
  for (const level of ['log', 'info', 'warn', 'error']) {
    const original = console[level];
    console[level] = (...args) => { send({ type: 'pk:console', level, text: args.map(String).join(' ').slice(0, 2000) }); original.apply(console, args); };
  }
  addEventListener('error', (e) => send({ type: 'pk:error', message: e.message }));
  addEventListener('unhandledrejection', (e) => send({ type: 'pk:error', message: String(e.reason) }));
  for (const name of ['alert', 'confirm', 'prompt']) window[name] = () => send({ type: 'pk:console', level: 'warn', text: name + '()은 프리뷰에서 쓸 수 없습니다' });
  addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    if (href.startsWith('#')) return;
    e.preventDefault();
    send({ type: 'pk:navigate', href });
  });
  addEventListener('message', (e) => {
    if (e.source !== parent || !e.data || e.data.type !== 'pk:styles') return;
    for (const s of e.data.styles) {
      const el = document.querySelector('style[data-pk-path="' + CSS.escape(s.path) + '"]');
      if (el) el.textContent = s.css;
    }
  });
})();
<\/script>`;

function buildDocument(path) {
  const warnings = [];
  const needsBuild = [];
  const styles = new Set();
  const doc = new DOMParser().parseFromString(files.get(path), 'text/html');
  for (const link of doc.querySelectorAll('link[rel="stylesheet"][href]')) {
    const href = link.getAttribute('href');
    const target = resolvePath(path, href);
    if (!target) { warnings.push(`외부 스타일은 불러오지 않습니다: ${href}`); link.remove(); continue; }
    if (NEEDS_BUILD.test(target)) { needsBuild.push(target); link.remove(); continue; }
    if (!files.has(target)) { warnings.push(`찾을 수 없는 파일: ${href}`); link.remove(); continue; }
    const style = doc.createElement('style');
    style.dataset.pkPath = target;
    style.textContent = files.get(target);
    styles.add(target);
    link.replaceWith(style);
  }
  for (const script of doc.querySelectorAll('script[src]')) {
    const src = script.getAttribute('src');
    const target = resolvePath(path, src);
    if (!target || !files.has(target)) { warnings.push(`찾을 수 없는 스크립트: ${src}`); script.remove(); continue; }
    if (NEEDS_BUILD.test(target)) { needsBuild.push(target); script.remove(); continue; }
    if (script.type === 'module') script.setAttribute('src', moduleUrl(target, warnings));
    else { script.removeAttribute('src'); script.textContent = files.get(target); }
  }
  const html = '<!doctype html>\n' + SHIM.replace('RUN_ID', String(state.runId)) + doc.documentElement.outerHTML;
  return { html, styles, warnings, needsBuild };
}

// ── 실행 ──────────────────────────────────────────
function render() {
  state.pending = false;
  $('rp-dot').hidden = true;
  $('rp-address').textContent = '/' + state.page;
  $('rp-back').disabled = state.historyIndex === 0;
  $('rp-forward').disabled = state.historyIndex >= state.history.length - 1;
  if (!files.has(state.page)) {
    $('rp-frame').hidden = true;
    $('rp-missing').hidden = false;
    $('rp-missing-text').textContent = `${state.page}이 없습니다. 파일을 만들거나 처음 상태로 되돌리세요.`;
    $('rp-notice').hidden = true;
    return;
  }
  $('rp-frame').hidden = false;
  $('rp-missing').hidden = true;
  state.runId += 1;
  clearConsole();
  const result = buildDocument(state.page);
  state.styles = result.styles;
  for (const w of result.warnings) addConsole('warn', w);
  $('rp-notice').hidden = result.needsBuild.length === 0;
  $('rp-notice').textContent = `빌드가 필요한 파일이라 적용되지 않습니다: ${result.needsBuild.join(', ')} (브라우저 빌드는 별도 이슈)`;
  $('rp-frame').srcdoc = result.html;
}

function updateStyles(paths) {
  $('rp-frame').contentWindow.postMessage(
    { type: 'pk:styles', styles: paths.map((path) => ({ path, css: files.get(path) })) },
    '*',
  );
}

/** 바뀐 파일에 따라 스타일만 바꾸거나 다시 실행한다 */
function scheduleRun(changedPath) {
  const styleOnly = changedPath && state.styles.has(changedPath);
  if (!$('rp-auto').checked) {
    state.pending = true;
    $('rp-dot').hidden = false;
    return;
  }
  clearTimeout(state.timer);
  state.timer = setTimeout(() => (styleOnly ? updateStyles([changedPath]) : render()), 500);
}

function go(path, push = true) {
  if (push) {
    state.history = state.history.slice(0, state.historyIndex + 1);
    state.history.push(path);
    state.historyIndex = state.history.length - 1;
  }
  state.page = path;
  if (files.has(path)) openFile(path);
  render();
}

// ── 콘솔 ──────────────────────────────────────────
let counts = { warn: 0, error: 0 };
function addConsole(level, text) {
  const li = document.createElement('li');
  li.dataset.level = level;
  li.textContent = `${level === 'error' ? '✖' : level === 'warn' ? '⚠' : '›'} ${text}`;
  $('rp-console-log').append(li);
  if (level in counts) counts[level] += 1;
  $('rp-console-count').textContent = `(경고 ${counts.warn} · 오류 ${counts.error})`;
  li.scrollIntoView({ block: 'nearest' });
}
function clearConsole() {
  $('rp-console-log').replaceChildren();
  counts = { warn: 0, error: 0 };
  $('rp-console-count').textContent = '';
}

window.addEventListener('message', (e) => {
  if (e.source !== $('rp-frame').contentWindow || !e.data || e.data.runId !== state.runId) return;
  const data = e.data;
  if (data.type === 'pk:console' && typeof data.text === 'string') addConsole(data.level, data.text);
  else if (data.type === 'pk:error') addConsole('error', `처리되지 않은 오류: ${String(data.message)}`);
  else if (data.type === 'pk:navigate' && typeof data.href === 'string') {
    const target = resolvePath(state.page, data.href);
    if (!target) addConsole('warn', `외부 링크는 프리뷰에서 열지 않습니다: ${data.href}`);
    else if (!files.has(target)) addConsole('warn', `찾을 수 없는 페이지: ${data.href}`);
    else go(target);
  }
});

// ── 편집기 ────────────────────────────────────────
function openFile(path) {
  state.editing = path;
  $('rp-code').value = files.get(path) ?? '';
  renderTabs();
}

function renderTabs() {
  $('rp-tabs').replaceChildren(
    ...[...files.keys()].map((path) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = path;
      b.setAttribute('aria-pressed', String(path === state.editing));
      b.addEventListener('click', () => {
        openFile(path);
        if (path.endsWith('.html') && path !== state.page) go(path);
      });
      return b;
    }),
  );
}

$('rp-code').addEventListener('input', (e) => {
  files.set(state.editing, e.target.value);
  scheduleRun(state.editing);
});
$('rp-code').addEventListener('keydown', (e) => {
  if (e.key === 'Tab' && !e.shiftKey) {
    e.preventDefault();
    e.target.setRangeText('  ', e.target.selectionStart, e.target.selectionEnd, 'end');
    e.target.dispatchEvent(new Event('input'));
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); render(); }
});

// ── 도구 막대 ─────────────────────────────────────
$('rp-run').addEventListener('click', render);
$('rp-reload').addEventListener('click', render);
$('rp-back').addEventListener('click', () => { state.historyIndex -= 1; go(state.history[state.historyIndex], false); });
$('rp-forward').addEventListener('click', () => { state.historyIndex += 1; go(state.history[state.historyIndex], false); });
$('rp-category').addEventListener('change', (e) => go(`preview/${e.target.value}.html`));
$('rp-width').addEventListener('change', (e) => { $('rp-frame').style.maxWidth = e.target.value ? `${e.target.value}px` : ''; });
$('rp-auto').addEventListener('change', (e) => { if (e.target.checked && state.pending) render(); });
$('rp-console-toggle').addEventListener('click', (e) => {
  const open = e.currentTarget.getAttribute('aria-expanded') !== 'true';
  e.currentTarget.setAttribute('aria-expanded', String(open));
  e.currentTarget.firstChild.textContent = open ? '▾ 콘솔 ' : '▸ 콘솔 ';
  $('rp-console-log').hidden = !open;
});
$('rp-console-clear').addEventListener('click', clearConsole);

// ── 시연 버튼 ─────────────────────────────────────
$('demo-palette').addEventListener('click', () => {
  paletteIndex = (paletteIndex + 1) % PALETTES.length;
  files.set('tokens.css', tokensCss(PALETTES[paletteIndex]));
  if (state.editing === 'tokens.css') openFile('tokens.css');
  scheduleRun('tokens.css');
});
$('demo-error').addEventListener('click', () => {
  files.set('main.js', files.get('main.js') + '\nnotDefinedFunction();\n');
  openFile('main.js');
  scheduleRun('main.js');
});
$('demo-scss').addEventListener('click', () => {
  const html = files.get('preview/landing.html');
  if (!html.includes('_palette.scss')) {
    files.set('preview/landing.html', html.replace('<link rel="stylesheet" href="wireframe.css" />', '<link rel="stylesheet" href="wireframe.css" />\n  <link rel="stylesheet" href="../_palette.scss" />'));
  }
  openFile('preview/landing.html');
  go('preview/landing.html');
});
function reset() {
  files = initialFiles();
  $('rp-category').value = 'landing';
  state.history = ['preview/landing.html'];
  state.historyIndex = 0;
  go('preview/landing.html', false);
}
$('demo-reset').addEventListener('click', reset);
$('rp-missing-reset').addEventListener('click', reset);

openFile(state.editing);
render();
