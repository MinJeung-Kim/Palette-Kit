// HTML 편집기에 처음 보여 줄 카테고리별 와이어프레임 구조 (고치기 전까지 팔레트·카테고리에서 계산한다).
// 프리뷰 와이어프레임 컴포넌트(components/preview/PreviewStage/wireframes)와 같은 구조를 요약한 것이다.
// 아래 편집기에서 고른 스타일 형식에 맞춰 스타일시트 연결 코드와 본문 클래스를 바꾼다.
import type { DesignCategory, StyleFormat } from '@/types/palettekit';
import { STYLE_FILE_NAMES } from './categories';

/** 와이어프레임 HTML이 들어 있는 출력 폴더 */
export const PREVIEW_DIR = 'preview';

/** 아래 편집기에 열린 스타일 파일이 없을 때 기준으로 삼는 형식 */
const DEFAULT_STYLE_FORMAT: StyleFormat = 'css';

/** semantic: 의미 클래스(.gnb 등)를 스타일시트에서 칠한다. utility: Tailwind 유틸리티 클래스로 칠한다. */
type MarkupStyle = 'semantic' | 'utility';

const MARKUP_STYLES: Record<StyleFormat, MarkupStyle> = {
  css: 'semantic',
  scss: 'semantic',
  tailwind: 'utility',
  'tailwind-v3': 'utility',
};

// 와이어프레임 HTML은 preview/ 안에 있고 스타일 파일은 출력 루트에 있으므로 한 단계 위를 가리킨다.
// SCSS·Tailwind v3 출력은 브라우저가 바로 읽지 못하므로 빌드 결과 CSS를 연결한다.
const STYLESHEET_LINKS: Record<StyleFormat, readonly string[]> = {
  css: [`<link rel="stylesheet" href="../${STYLE_FILE_NAMES.css}" />`],
  scss: [
    `<!-- ${STYLE_FILE_NAMES.scss}는 스타일시트에서 @use로 불러오고, Sass로 컴파일한 CSS를 연결합니다 -->`,
    '<link rel="stylesheet" href="../style.css" />',
  ],
  tailwind: [
    `<!-- Tailwind v4(Vite 플러그인·CLI)가 ${STYLE_FILE_NAMES.tailwind}을 빌드합니다 -->`,
    `<link rel="stylesheet" href="../${STYLE_FILE_NAMES.tailwind}" />`,
  ],
  'tailwind-v3': [
    `<!-- ${STYLE_FILE_NAMES['tailwind-v3']}(v3)로 빌드한 CSS를 연결합니다 -->`,
    '<link rel="stylesheet" href="../output.css" />',
  ],
};

const SEMANTIC_HTML: Record<DesignCategory, readonly string[]> = {
  landing: [
    '<header class="gnb">',
    '  <a class="logo" href="/">Brand</a>',
    '  <a class="cta" href="#start">시작하기</a>',
    '</header>',
    '<section class="hero">',
    '  <h1>팀의 색을 한 번에</h1>',
    '  <p>60-30-10 배색으로 만든 히어로 섹션 예시</p>',
    '  <a class="btn" href="#start">무료로 시작</a>',
    '</section>',
    '<section class="features">',
    '  <article>피처 카드 1</article>',
    '  <article>피처 카드 2</article>',
    '  <article>피처 카드 3</article>',
    '</section>',
  ],
  dashboard: [
    '<aside class="sidebar">',
    '  <a aria-current="page">개요</a>',
    '  <a>리포트</a>',
    '</aside>',
    '<main>',
    '  <section class="kpis">',
    '    <div class="kpi">매출 <b>1,240</b></div>',
    '    <div class="kpi">방문 <b>8,310</b></div>',
    '    <div class="kpi">전환 <b>3.2%</b></div>',
    '    <div class="kpi">이탈 <b>41%</b></div>',
    '  </section>',
    '  <figure class="chart" aria-label="주간 매출"></figure>',
    '</main>',
  ],
  poster: [
    '<article class="poster">  <!-- aspect-ratio: 1 / 1.414 -->',
    '  <h1>COLOR<br>WEEK<br>2026</h1>',
    '  <div class="shape" aria-hidden="true"></div>',
    '  <p class="meta">12.20 SAT · 성수 갤러리</p>',
    '</article>',
    '',
    '@media print {',
    '  .poster { width: 210mm; height: 297mm; }',
    '}',
  ],
  mobile: [
    '<div class="device">  <!-- 375 × 812 -->',
    '  <div class="status-bar"></div>',
    '  <header class="app-bar">홈</header>',
    '  <ul class="stories">…</ul>',
    '  <ul class="feed">',
    '    <li>카드</li><li>카드</li><li>카드</li>',
    '  </ul>',
    '  <nav class="tab-bar">홈 · 검색 · 저장 · 내 정보</nav>',
    '  <button class="fab" aria-label="새 글"></button>',
    '</div>',
  ],
};

// 색 클래스는 codeExporter의 Tailwind 출력(v4 --color-brand-*, v3 brand.*)이 만드는 이름을 쓴다.
// 투명도·크기는 v3 기본 스케일에도 있는 값만 써서 두 버전에서 같은 마크업이 동작하게 한다.
const FEATURE_CARD = 'rounded-lg bg-brand-surface p-3 text-xs text-brand-text-muted';
const KPI_CARD = 'rounded-lg bg-brand-surface p-2.5 text-xs text-brand-text-muted';
const KPI_VALUE = 'block text-base text-brand-text';
const FEED_ITEM = 'h-11 rounded-md bg-brand-surface';

const UTILITY_HTML: Record<DesignCategory, readonly string[]> = {
  landing: [
    '<header class="flex items-center justify-between rounded-lg bg-brand-surface px-3 py-2.5">',
    '  <a class="font-bold text-brand-primary" href="/">Brand</a>',
    '  <a class="rounded-md bg-brand-accent px-3 py-1 text-xs font-bold text-brand-on-accent" href="#start">시작하기</a>',
    '</header>',
    '<section class="py-4">',
    '  <h1 class="mb-2 text-2xl font-bold text-brand-text">팀의 색을 한 번에</h1>',
    '  <p class="mb-3 text-sm text-brand-text-muted">60-30-10 배색으로 만든 히어로 섹션 예시</p>',
    '  <a class="inline-block rounded-md bg-brand-primary px-3.5 py-2 text-sm font-bold text-brand-on-primary" href="#start">무료로 시작</a>',
    '</section>',
    '<section class="grid gap-2.5 sm:grid-cols-3">',
    `  <article class="${FEATURE_CARD}">피처 카드 1</article>`,
    `  <article class="${FEATURE_CARD}">피처 카드 2</article>`,
    `  <article class="${FEATURE_CARD}">피처 카드 3</article>`,
    '</section>',
  ],
  dashboard: [
    '<aside class="rounded-lg bg-brand-surface p-2.5">',
    '  <a class="block rounded bg-brand-primary px-2 py-1 text-brand-on-primary" aria-current="page">개요</a>',
    '  <a class="block px-2 py-1 text-brand-text-muted">리포트</a>',
    '</aside>',
    '<main>',
    '  <section class="mb-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">',
    `    <div class="${KPI_CARD}">매출 <b class="${KPI_VALUE}">1,240</b></div>`,
    `    <div class="${KPI_CARD}">방문 <b class="${KPI_VALUE}">8,310</b></div>`,
    `    <div class="${KPI_CARD}">전환 <b class="${KPI_VALUE}">3.2%</b></div>`,
    `    <div class="${KPI_CARD}">이탈 <b class="${KPI_VALUE}">41%</b></div>`,
    '  </section>',
    '  <figure class="h-36 rounded-lg bg-brand-surface" aria-label="주간 매출"></figure>',
    '</main>',
  ],
  poster: [
    '<article class="flex aspect-[1/1.414] flex-col justify-between bg-brand-primary p-5 text-brand-on-primary print:h-[297mm] print:w-[210mm]">',
    '  <h1 class="text-4xl font-bold leading-none">COLOR<br>WEEK<br>2026</h1>',
    '  <div class="h-24 w-24 self-end rounded-full bg-brand-accent" aria-hidden="true"></div>',
    '  <p class="text-xs opacity-80">12.20 SAT · 성수 갤러리</p>',
    '</article>',
  ],
  mobile: [
    '<div class="relative flex h-[812px] w-[375px] flex-col gap-2 bg-brand-bg p-2.5">',
    '  <div class="h-2.5 rounded bg-brand-text-muted/25"></div>',
    '  <header class="rounded-md bg-brand-surface px-2 py-1 text-xs font-bold text-brand-text">홈</header>',
    '  <ul class="flex gap-1.5">…</ul>',
    '  <ul class="space-y-2">',
    `    <li class="${FEED_ITEM}">카드</li>`,
    `    <li class="${FEED_ITEM}">카드</li>`,
    `    <li class="${FEED_ITEM}">카드</li>`,
    '  </ul>',
    '  <nav class="mt-auto rounded-lg bg-brand-surface p-2 text-xs text-brand-text-muted">홈 · 검색 · 저장 · 내 정보</nav>',
    '  <button class="absolute bottom-14 right-4 h-9 w-9 rounded-full bg-brand-accent" aria-label="새 글"></button>',
    '</div>',
  ],
};

const MARKUP: Record<MarkupStyle, Record<DesignCategory, readonly string[]>> = {
  semantic: SEMANTIC_HTML,
  utility: UTILITY_HTML,
};

/** 카테고리 와이어프레임 HTML. 스타일 형식이 없으면(열린 스타일 탭 없음) CSS 기준으로 보여 준다. */
export function wireframeHtml(category: DesignCategory, format: StyleFormat | null): string {
  const styleFormat = format ?? DEFAULT_STYLE_FORMAT;
  const body = MARKUP[MARKUP_STYLES[styleFormat]][category];
  return [...STYLESHEET_LINKS[styleFormat], '', ...body].join('\n');
}

/** 폴더를 뺀 와이어프레임 파일 이름 (파일 트리의 preview 폴더 안에 보인다) */
export function wireframeBaseName(category: DesignCategory): string {
  return `${category}.html`;
}

/** 출력 루트 기준 와이어프레임 파일 경로 (편집기 탭 이름) */
export function wireframeFileName(category: DesignCategory): string {
  return `${PREVIEW_DIR}/${wireframeBaseName(category)}`;
}
