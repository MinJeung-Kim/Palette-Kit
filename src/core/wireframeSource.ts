// 작업 공간의 카테고리 출력 HTML과 레이아웃 스타일 (#39, ADR 0010).
// 프리뷰는 이 파일을 실행용 샌드박스에서 그대로 실행하므로, 완전한 HTML 문서로 만들고
// 색은 ../tokens.css의 --pk-* 변수, 레이아웃은 wireframe.css로 칠한다.
import type { DesignCategory } from '@/types/palettekit';
import { CATEGORY_LABELS, STYLE_FILE_NAMES } from './categories';

/** 와이어프레임 HTML이 들어 있는 출력 폴더 */
export const PREVIEW_DIR = 'preview';

/** 와이어프레임 레이아웃 스타일 파일 이름 (preview/ 안) */
export const WIREFRAME_CSS_NAME = 'wireframe.css';

/** 와이어프레임 HTML이 함께 실행하는 사용자 스크립트 (출력 루트). 처음에는 빈 파일이다 */
export const SCRIPT_FILE_PATH = 'script.js';

const BODY_HTML: Record<DesignCategory, readonly string[]> = {
  landing: [
    '<header class="gnb">',
    '  <a class="logo" href="#top">Brand</a>',
    '  <a class="cta" href="#start">시작하기</a>',
    '</header>',
    '<section class="hero">',
    '  <div>',
    '    <h1>팀의 색을 한 번에</h1>',
    '    <p>60-30-10 배색으로 만든 히어로 섹션 예시</p>',
    '    <a class="btn" href="#start">무료로 시작</a>',
    '  </div>',
    '  <div class="art" aria-hidden="true"></div>',
    '</section>',
    '<section class="features">',
    '  <article>피처 카드 1</article>',
    '  <article>피처 카드 2</article>',
    '  <article>피처 카드 3</article>',
    '</section>',
  ],
  dashboard: [
    '<div class="dashboard">',
    '  <aside class="side" aria-hidden="true">',
    '    <i class="active"></i><i></i><i></i><i></i><i></i>',
    '  </aside>',
    '  <main>',
    '    <section class="kpis">',
    '      <div class="kpi">매출 <b>1,240</b></div>',
    '      <div class="kpi">방문 <b>8,310</b></div>',
    '      <div class="kpi">전환 <b>3.2%</b></div>',
    '      <div class="kpi">이탈 <b>41%</b></div>',
    '    </section>',
    '    <figure class="chart" role="img" aria-label="주간 매출 차트 예시">',
    '      <span class="h40"></span><span class="h65"></span><span class="h50"></span>',
    '      <span class="h90 hi"></span><span class="h60"></span><span class="h75"></span>',
    '    </figure>',
    '  </main>',
    '</div>',
  ],
  poster: [
    '<article class="poster">',
    '  <h1>COLOR<br />WEEK<br />2026</h1>',
    '  <div class="shape" aria-hidden="true"></div>',
    '  <p class="meta">12.20 SAT · 성수 갤러리 · A4 1:1.414</p>',
    '</article>',
  ],
  mobile: [
    '<div class="phone">',
    '  <div class="status-bar" aria-hidden="true"></div>',
    '  <header class="app-bar">홈</header>',
    '  <div class="stories" aria-hidden="true"><span></span><span></span><span></span><span></span></div>',
    '  <div class="item"></div>',
    '  <div class="item"></div>',
    '  <div class="item"></div>',
    '  <nav class="tab-bar" aria-hidden="true"></nav>',
    '  <span class="fab" aria-hidden="true"></span>',
    '</div>',
  ],
};

/**
 * 카테고리 와이어프레임 HTML 문서. 스타일은 출력 루트의 tokens.css(색)와 wireframe.css(레이아웃)이고,
 * 출력 루트의 script.js를 본문 끝에서 실행한다.
 */
export function wireframeHtml(category: DesignCategory): string {
  return [
    '<!doctype html>',
    '<html lang="ko">',
    '<head>',
    '  <meta charset="utf-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1" />',
    `  <title>${CATEGORY_LABELS[category]}</title>`,
    `  <link rel="stylesheet" href="../${STYLE_FILE_NAMES.css}" />`,
    `  <link rel="stylesheet" href="${WIREFRAME_CSS_NAME}" />`,
    '</head>',
    `<body class="pk-${category}">`,
    ...BODY_HTML[category].map((line) => `  ${line}`),
    `  <script src="../${SCRIPT_FILE_PATH}"></script>`,
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

/** 폴더를 뺀 와이어프레임 파일 이름 (파일 트리의 preview 폴더 안에 보인다) */
export function wireframeBaseName(category: DesignCategory): string {
  return `${category}.html`;
}

/** 출력 루트 기준 와이어프레임 파일 경로 (편집기 탭 이름) */
export function wireframeFileName(category: DesignCategory): string {
  return `${PREVIEW_DIR}/${wireframeBaseName(category)}`;
}

/** 출력 루트 기준 레이아웃 스타일 파일 경로 */
export const WIREFRAME_CSS_PATH = `${PREVIEW_DIR}/${WIREFRAME_CSS_NAME}`;

/** 와이어프레임 레이아웃. 색은 --pk-* 변수로만 칠한다 (팔레트와 무관한 고정 내용) */
export const WIREFRAME_CSS = `/* 와이어프레임 레이아웃. 색은 ../tokens.css의 --pk-* 변수로 칠합니다. */
*, *::before, *::after { box-sizing: border-box; }

body {
  margin: 0;
  padding: 18px;
  background: var(--pk-bg);
  color: var(--pk-text);
  font-family: "Noto Sans KR", system-ui, sans-serif;
}

a { color: inherit; }

/* 랜딩페이지 */
.pk-landing { display: grid; gap: 18px; align-content: start; }
.gnb { display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; border-radius: 8px; background: var(--pk-surface); }
.logo { display: block; width: 64px; height: 14px; border-radius: 3px; background: var(--pk-primary); font-size: 0; }
.cta { padding: 5px 12px; border-radius: 5px; background: var(--pk-accent); color: var(--pk-on-accent); font-size: 12px; font-weight: 700; text-decoration: none; }
.hero { display: grid; grid-template-columns: 1.3fr 1fr; gap: 14px; }
.hero h1 { margin: 0 0 8px; font-size: 24px; }
.hero p { margin: 0 0 12px; color: var(--pk-text-muted); font-size: 13px; }
.btn { display: inline-block; padding: 8px 14px; border-radius: 6px; background: var(--pk-primary); color: var(--pk-on-primary); font-size: 13px; font-weight: 700; text-decoration: none; }
.art { min-height: 120px; border-radius: 8px; background: var(--pk-secondary); opacity: 0.35; }
.features { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.features article { min-height: 70px; padding: 12px; border-radius: 8px; background: var(--pk-surface); color: var(--pk-text-muted); font-size: 12px; }

/* 대시보드 */
.dashboard { display: grid; grid-template-columns: 90px 1fr; gap: 10px; }
.side { min-height: 280px; padding: 10px; border-radius: 8px; background: var(--pk-surface); }
.side i { display: block; height: 9px; margin-bottom: 10px; border-radius: 3px; background: var(--pk-text-muted); opacity: 0.35; }
.side .active { background: var(--pk-primary); opacity: 1; }
.kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 10px; }
.kpi { padding: 10px; border-radius: 8px; background: var(--pk-surface); color: var(--pk-text-muted); font-size: 12px; }
.kpi b { display: block; color: var(--pk-text); font-size: 16px; }
.chart { display: flex; align-items: flex-end; gap: 8px; height: 140px; margin: 0; padding: 10px; border-radius: 8px; background: var(--pk-surface); }
.chart span { flex: 1; border-radius: 3px 3px 0 0; background: var(--pk-primary); opacity: 0.6; }
.chart .hi { background: var(--pk-accent); opacity: 1; }
.h40 { height: 40%; } .h50 { height: 50%; } .h60 { height: 60%; }
.h65 { height: 65%; } .h75 { height: 75%; } .h90 { height: 90%; }

/* 포스터 (A4 비율) */
.poster { display: flex; flex-direction: column; justify-content: space-between; max-width: 300px; aspect-ratio: 1 / 1.414; margin: 0 auto; padding: 20px; border-radius: 4px; background: var(--pk-primary); color: var(--pk-on-primary); }
.poster h1 { margin: 0; font-size: 36px; line-height: 1.05; }
.shape { align-self: flex-end; width: 90px; height: 90px; border-radius: 50%; background: var(--pk-accent); }
.meta { margin: 0; font-size: 11px; opacity: 0.85; }

@media print {
  .poster { width: 210mm; max-width: none; height: 297mm; }
}

/* 모바일 앱 (375×812 프레임 축소판) */
.phone { position: relative; display: flex; flex-direction: column; gap: 8px; width: 220px; height: 420px; margin: 0 auto; padding: 10px; border: 7px solid #1d1d1f; border-radius: 28px; background: var(--pk-bg); }
.status-bar { height: 10px; border-radius: 3px; background: var(--pk-text-muted); opacity: 0.25; }
.app-bar { padding: 4px 8px; border-radius: 6px; background: var(--pk-surface); font-size: 12px; font-weight: 700; }
.stories { display: flex; gap: 6px; }
.stories span { width: 40px; height: 40px; border-radius: 50%; background: var(--pk-secondary); opacity: 0.5; }
.item { height: 44px; border-radius: 6px; background: var(--pk-surface); }
.tab-bar { height: 34px; margin-top: auto; border-radius: 8px; background: var(--pk-surface); }
.fab { position: absolute; right: 16px; bottom: 58px; width: 34px; height: 34px; border-radius: 50%; background: var(--pk-accent); }

/* 프리뷰 폭이 좁으면(모바일 폭 등) 칸을 한 줄로 쌓는다 */
@media (max-width: 520px) {
  .hero, .features, .dashboard { grid-template-columns: 1fr; }
  .kpis { grid-template-columns: repeat(2, 1fr); }
  .side { min-height: 0; }
}
`;
