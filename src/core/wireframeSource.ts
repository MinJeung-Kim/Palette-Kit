// HTML 편집기에 보여 줄 카테고리별 와이어프레임 구조 (읽기 전용 코드).
// 프리뷰 와이어프레임 컴포넌트(components/PreviewCanvas/wireframes)와 같은 구조를 요약한 것이다.
import type { DesignCategory } from '../types/palettekit';

const WIREFRAME_HTML: Record<DesignCategory, readonly string[]> = {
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

export function wireframeHtml(category: DesignCategory): string {
  return WIREFRAME_HTML[category].join('\n');
}

export function wireframeFileName(category: DesignCategory): string {
  return `preview/${category}.html`;
}
