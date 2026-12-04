// 프로젝트 생성의 정적 템플릿 (docs/architecture/api.md "정적 템플릿").
// 설정 파일과 기본 화면은 AI 없이 여기서 만든다. 색은 코드 변환기 출력을 그대로 쓴다.
import type {
  ColorPalette,
  GeneratedFile,
  ProjectScaffoldSpec,
  TargetFramework,
  TargetStyling,
} from '@/types/palettekit';
import { CATEGORY_LABELS } from './categories';
import { exportPalette } from './codeExporter';
import { DEFAULT_WIKI_DOCS } from './wikiSeeds';

export const TARGET_FRAMEWORKS = ['react', 'vue', 'vanilla'] as const satisfies readonly TargetFramework[];
export const TARGET_STYLINGS = ['scss', 'tailwind', 'css'] as const satisfies readonly TargetStyling[];

/** 생성 프로젝트 이름. 폴더명에는 OS 사용자명이 들어갈 수 있어 고정 이름을 쓴다. */
export const STARTER_PROJECT_NAME = 'palettekit-starter';
export const STARTER_ZIP_FILE_NAME = `${STARTER_PROJECT_NAME}.zip`;

/** 프로젝트 파일을 쓸 수 있는 하위 폴더 (.claude/rules/security.md "로컬 파일 쓰기") */
export const SCAFFOLD_ROOTS = ['src'] as const;
/** 프로젝트 루트에 바로 쓰는 정적 파일 */
export const SCAFFOLD_ROOT_FILES = [
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'index.html',
  '.gitignore',
] as const;

const WIKI_DIR = 'wiki';
const SETUP_SH = 'setup.sh';
const SETUP_BAT = 'setup.bat';
/** ZIP에 담을 수 있는 경로: 프로젝트 파일 + wiki 문서 + 설치 스크립트 */
export const ZIP_ROOTS = [...SCAFFOLD_ROOTS, WIKI_DIR] as const;
export const ZIP_ROOT_FILES = [...SCAFFOLD_ROOT_FILES, SETUP_SH, SETUP_BAT] as const;

// 생성 프로젝트의 의존성 버전. 이 앱이 쓰는 버전과 맞추고, 없는 패키지는 npm 최신 안정판을 쓴다.
const VERSIONS = {
  vite: '^8.4.1',
  typescript: '~6.0.3',
  react: '^19.3.1',
  reactDom: '^19.3.1',
  typesReact: '^19.3.3',
  typesReactDom: '^19.3.0',
  pluginReact: '^6.3.0',
  vue: '^3.5.47',
  pluginVue: '^6.1.1',
  vueTsc: '^3.3.14',
  sass: '^1.108.2',
  tailwind: '^4.3.5',
  tailwindVite: '^4.3.5',
} as const;

const JSON_INDENT = 2;

/** 색 토큰 파일 경로 (docs/architecture/api.md "생성 파일 이름") */
export function themeFilePath(styling: TargetStyling): string {
  return styling === 'scss' ? 'src/styles/_theme.scss' : 'src/styles/theme.css';
}

/** 앱 진입 스크립트 경로 */
export function entryScriptPath(framework: TargetFramework): string {
  return framework === 'react' ? 'src/main.tsx' : 'src/main.ts';
}

/** 기본 화면 파일 경로 */
export function appFilePath(framework: TargetFramework): string {
  switch (framework) {
    case 'react':
      return 'src/App.tsx';
    case 'vue':
      return 'src/App.vue';
    case 'vanilla':
      return 'src/app.ts';
  }
}

/** 기본 화면 스타일 경로. Tailwind는 테마 파일 하나로 끝난다. */
function appStylePath(styling: TargetStyling): string {
  switch (styling) {
    case 'scss':
      return 'src/styles/app.scss';
    case 'css':
      return 'src/styles/app.css';
    case 'tailwind':
      return themeFilePath('tailwind');
  }
}

function json(value: unknown): string {
  return `${JSON.stringify(value, null, JSON_INDENT)}\n`;
}

function packageJson(spec: ProjectScaffoldSpec): string {
  const dependencies: Record<string, string> = {};
  const devDependencies: Record<string, string> = {
    typescript: VERSIONS.typescript,
    vite: VERSIONS.vite,
  };
  let typecheck = 'tsc --noEmit';

  if (spec.framework === 'react') {
    dependencies['react'] = VERSIONS.react;
    dependencies['react-dom'] = VERSIONS.reactDom;
    devDependencies['@types/react'] = VERSIONS.typesReact;
    devDependencies['@types/react-dom'] = VERSIONS.typesReactDom;
    devDependencies['@vitejs/plugin-react'] = VERSIONS.pluginReact;
  } else if (spec.framework === 'vue') {
    dependencies['vue'] = VERSIONS.vue;
    devDependencies['@vitejs/plugin-vue'] = VERSIONS.pluginVue;
    devDependencies['vue-tsc'] = VERSIONS.vueTsc;
    typecheck = 'vue-tsc --noEmit';
  }

  if (spec.styling === 'scss') devDependencies['sass'] = VERSIONS.sass;
  if (spec.styling === 'tailwind') {
    devDependencies['tailwindcss'] = VERSIONS.tailwind;
    devDependencies['@tailwindcss/vite'] = VERSIONS.tailwindVite;
  }

  return json({
    name: STARTER_PROJECT_NAME,
    private: true,
    version: '0.0.0',
    type: 'module',
    scripts: { dev: 'vite', build: `${typecheck} && vite build`, preview: 'vite preview' },
    dependencies,
    devDependencies: sortKeys(devDependencies),
  });
}

function sortKeys(record: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(record).sort(([a], [b]) => a.localeCompare(b)));
}

function tsconfigJson(framework: TargetFramework): string {
  return json({
    compilerOptions: {
      target: 'ES2022',
      lib: ['ES2022', 'DOM', 'DOM.Iterable'],
      module: 'ESNext',
      moduleResolution: 'bundler',
      ...(framework === 'react' ? { jsx: 'react-jsx' } : {}),
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      types: ['vite/client'],
    },
    include: ['src'],
  });
}

function viteConfig(spec: ProjectScaffoldSpec): string {
  const imports = ["import { defineConfig } from 'vite';"];
  const plugins: string[] = [];
  if (spec.framework === 'react') {
    imports.push("import react from '@vitejs/plugin-react';");
    plugins.push('react()');
  } else if (spec.framework === 'vue') {
    imports.push("import vue from '@vitejs/plugin-vue';");
    plugins.push('vue()');
  }
  if (spec.styling === 'tailwind') {
    imports.push("import tailwindcss from '@tailwindcss/vite';");
    plugins.push('tailwindcss()');
  }
  return [...imports, '', `export default defineConfig({ plugins: [${plugins.join(', ')}] });`, ''].join(
    '\n',
  );
}

function indexHtml(spec: ProjectScaffoldSpec): string {
  return [
    '<!doctype html>',
    '<html lang="ko">',
    '  <head>',
    '    <meta charset="UTF-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    `    <title>${CATEGORY_LABELS[spec.category]} · PaletteKit 스타터</title>`,
    '  </head>',
    '  <body>',
    '    <div id="app"></div>',
    `    <script type="module" src="/${entryScriptPath(spec.framework)}"></script>`,
    '  </body>',
    '</html>',
    '',
  ].join('\n');
}

/** 기본 화면의 문구. 모든 프레임워크가 같은 내용을 그린다. */
function screenText(spec: ProjectScaffoldSpec) {
  return {
    badge: CATEGORY_LABELS[spec.category],
    title: '팔레트 스타터',
    body: `PaletteKit에서 고른 팔레트를 적용한 기본 화면입니다. 색은 ${themeFilePath(spec.styling)}에서 바꿀 수 있습니다.`,
    action: '시작하기',
  };
}

/** 기본 화면 요소별 class. Tailwind는 브랜드 색 유틸리티를, 나머지는 app 스타일의 class를 쓴다. */
function screenClasses(styling: TargetStyling) {
  if (styling === 'tailwind') {
    return {
      page: 'min-h-screen bg-brand-bg p-8 font-sans text-brand-text',
      card: 'mx-auto max-w-xl rounded-xl bg-brand-surface p-8 shadow',
      badge: 'inline-block rounded-full bg-brand-accent px-3 py-1 text-sm text-brand-on-accent',
      title: 'mt-4 text-3xl font-bold',
      body: 'mt-2 text-brand-text-muted',
      action: 'mt-6 rounded-lg bg-brand-primary px-5 py-2 font-semibold text-brand-on-primary',
    };
  }
  return {
    page: 'page',
    card: 'card',
    badge: 'badge',
    title: 'title',
    body: 'body',
    action: 'action',
  };
}

function styleImportPath(spec: ProjectScaffoldSpec): string {
  return `./${appStylePath(spec.styling).replace(/^src\//, '')}`;
}

function reactFiles(spec: ProjectScaffoldSpec): GeneratedFile[] {
  const text = screenText(spec);
  const cls = screenClasses(spec.styling);
  const main = [
    "import { StrictMode } from 'react';",
    "import { createRoot } from 'react-dom/client';",
    '',
    "import { App } from './App';",
    `import '${styleImportPath(spec)}';`,
    '',
    "const root = document.getElementById('app');",
    'if (root) {',
    '  createRoot(root).render(',
    '    <StrictMode>',
    '      <App />',
    '    </StrictMode>,',
    '  );',
    '}',
    '',
  ].join('\n');
  const app = [
    'export function App() {',
    '  return (',
    `    <main className="${cls.page}">`,
    `      <section className="${cls.card}">`,
    `        <span className="${cls.badge}">${text.badge}</span>`,
    `        <h1 className="${cls.title}">${text.title}</h1>`,
    `        <p className="${cls.body}">${text.body}</p>`,
    `        <button type="button" className="${cls.action}">`,
    `          ${text.action}`,
    '        </button>',
    '      </section>',
    '    </main>',
    '  );',
    '}',
    '',
  ].join('\n');
  return [
    { path: entryScriptPath('react'), content: main },
    { path: appFilePath('react'), content: app },
  ];
}

function vueFiles(spec: ProjectScaffoldSpec): GeneratedFile[] {
  const text = screenText(spec);
  const cls = screenClasses(spec.styling);
  const main = [
    "import { createApp } from 'vue';",
    '',
    "import App from './App.vue';",
    `import '${styleImportPath(spec)}';`,
    '',
    "createApp(App).mount('#app');",
    '',
  ].join('\n');
  const app = [
    '<template>',
    `  <main class="${cls.page}">`,
    `    <section class="${cls.card}">`,
    `      <span class="${cls.badge}">${text.badge}</span>`,
    `      <h1 class="${cls.title}">${text.title}</h1>`,
    `      <p class="${cls.body}">${text.body}</p>`,
    `      <button type="button" class="${cls.action}">${text.action}</button>`,
    '    </section>',
    '  </main>',
    '</template>',
    '',
  ].join('\n');
  return [
    { path: entryScriptPath('vue'), content: main },
    { path: appFilePath('vue'), content: app },
  ];
}

function vanillaFiles(spec: ProjectScaffoldSpec): GeneratedFile[] {
  const text = screenText(spec);
  const cls = screenClasses(spec.styling);
  const main = [
    "import { renderApp } from './app';",
    `import '${styleImportPath(spec)}';`,
    '',
    "const root = document.getElementById('app');",
    'if (root) renderApp(root);',
    '',
  ].join('\n');
  const app = [
    '// 문자열 HTML 대신 요소를 만들어 붙인다',
    'function element<K extends keyof HTMLElementTagNameMap>(',
    '  tag: K,',
    '  className: string,',
    '  text = \'\',',
    '): HTMLElementTagNameMap[K] {',
    '  const node = document.createElement(tag);',
    '  node.className = className;',
    '  node.textContent = text;',
    '  return node;',
    '}',
    '',
    'export function renderApp(root: HTMLElement): void {',
    `  const page = element('main', '${cls.page}');`,
    `  const card = element('section', '${cls.card}');`,
    `  const action = element('button', '${cls.action}', '${text.action}');`,
    "  action.type = 'button';",
    '  card.append(',
    `    element('span', '${cls.badge}', '${text.badge}'),`,
    `    element('h1', '${cls.title}', '${text.title}'),`,
    `    element('p', '${cls.body}', '${text.body}'),`,
    '    action,',
    '  );',
    '  page.append(card);',
    '  root.append(page);',
    '}',
    '',
  ].join('\n');
  return [
    { path: entryScriptPath('vanilla'), content: main },
    { path: appFilePath('vanilla'), content: app },
  ];
}

function frameworkFiles(spec: ProjectScaffoldSpec): GeneratedFile[] {
  switch (spec.framework) {
    case 'react':
      return reactFiles(spec);
    case 'vue':
      return vueFiles(spec);
    case 'vanilla':
      return vanillaFiles(spec);
  }
}

/** 기본 화면 스타일. 색은 모두 테마 토큰을 거쳐 쓴다. */
function appStyle(styling: Exclude<TargetStyling, 'tailwind'>): string {
  const v =
    styling === 'scss'
      ? (name: string) => `$pk-${name}`
      : (name: string) => `var(--pk-${name})`;
  const head = styling === 'scss' ? "@use 'theme' as *;" : "@import './theme.css';";
  return [
    head,
    '',
    'body {',
    '  margin: 0;',
    `  background: ${v('bg')};`,
    `  color: ${v('text')};`,
    '  font-family: system-ui, sans-serif;',
    '}',
    '',
    '.page {',
    '  min-height: 100vh;',
    '  padding: 32px;',
    '  box-sizing: border-box;',
    '}',
    '',
    '.card {',
    '  max-width: 560px;',
    '  margin: 0 auto;',
    '  padding: 32px;',
    '  border-radius: 12px;',
    `  background: ${v('surface')};`,
    '}',
    '',
    '.badge {',
    '  display: inline-block;',
    '  padding: 4px 12px;',
    '  border-radius: 999px;',
    `  background: ${v('accent')};`,
    `  color: ${v('on-accent')};`,
    '  font-size: 14px;',
    '}',
    '',
    '.title {',
    '  margin: 16px 0 0;',
    '  font-size: 30px;',
    '}',
    '',
    '.body {',
    '  margin: 8px 0 0;',
    `  color: ${v('text-muted')};`,
    '}',
    '',
    '.action {',
    '  margin-top: 24px;',
    '  padding: 8px 20px;',
    '  border: 0;',
    '  border-radius: 8px;',
    `  background: ${v('primary')};`,
    `  color: ${v('on-primary')};`,
    '  font: inherit;',
    '  font-weight: 600;',
    '  cursor: pointer;',
    '}',
    '',
  ].join('\n');
}

function styleFiles(spec: ProjectScaffoldSpec, palette: ColorPalette): GeneratedFile[] {
  const theme = { path: themeFilePath(spec.styling), content: exportPalette(palette, spec.styling) };
  if (spec.styling === 'tailwind') return [theme];
  return [theme, { path: appStylePath(spec.styling), content: appStyle(spec.styling) }];
}

const GITIGNORE = ['node_modules', 'dist', ''].join('\n');

/**
 * 키 없이 만드는 프로젝트 파일 전체: 설정 파일 + 기본 화면 + 색 토큰.
 * 모든 경로는 SCAFFOLD_ROOTS·SCAFFOLD_ROOT_FILES 안에 있다.
 */
export function buildScaffoldFiles(
  spec: ProjectScaffoldSpec,
  palette: ColorPalette,
): GeneratedFile[] {
  return [
    { path: 'package.json', content: packageJson(spec) },
    { path: 'tsconfig.json', content: tsconfigJson(spec.framework) },
    { path: 'vite.config.ts', content: viteConfig(spec) },
    { path: 'index.html', content: indexHtml(spec) },
    { path: '.gitignore', content: GITIGNORE },
    ...frameworkFiles(spec),
    ...styleFiles(spec, palette),
  ];
}

// 설치 스크립트는 AI 출력 없이 고정 문자열로만 만든다 (.claude/rules/security.md)
const SETUP_SH_CONTENT = [
  '#!/bin/sh',
  '# PaletteKit 스타터: 의존성을 설치하고 개발 서버를 연다',
  'set -e',
  'cd "$(dirname "$0")"',
  'if command -v pnpm >/dev/null 2>&1; then',
  '  pnpm install',
  '  pnpm dev',
  'else',
  '  npm install',
  '  npm run dev',
  'fi',
  '',
].join('\n');

// 배치 파일은 CRLF 줄바꿈이어야 cmd가 안정적으로 읽는다
const SETUP_BAT_CONTENT = [
  '@echo off',
  'rem PaletteKit 스타터: 의존성을 설치하고 개발 서버를 연다',
  'cd /d "%~dp0"',
  'where pnpm >nul 2>nul',
  'if %errorlevel%==0 (',
  '  call pnpm install',
  '  call pnpm dev',
  ') else (',
  '  call npm install',
  '  call npm run dev',
  ')',
  '',
].join('\r\n');

/** ZIP 폴백 파일 목록: 프로젝트 + 기본 wiki 문서 + 설치 스크립트 */
export function buildZipFiles(projectFiles: readonly GeneratedFile[]): GeneratedFile[] {
  return [
    ...projectFiles,
    ...DEFAULT_WIKI_DOCS.map((doc) => ({ path: `${WIKI_DIR}/${doc.fileName}`, content: doc.content })),
    { path: SETUP_SH, content: SETUP_SH_CONTENT, executable: true },
    { path: SETUP_BAT, content: SETUP_BAT_CONTENT },
  ];
}
