// PaletteKit 프로토타입 공용 스크립트. 화면에 있는 요소에만 동작을 붙인다. 실제 로직·네트워크 요청은 없다.

const TOAST_MS = 1800;
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const WCAG_MIN = 4.5;
const DARK_TEXT = '#0F172A';
const LIGHT_TEXT = '#FFFFFF';
const PURE_BLACK = '#000000';
const MUTED_L_STEP = 0.02;
// 조절한 패널 크기를 저장하는 키 (화면 설정이라 개인정보가 아니다)
const LAYOUT_STORAGE_KEY = 'palettekit-proto-layout';
const SCAFFOLD_STEP_MS = 600;
const DEFAULT_CATEGORY = 'landing';

// 분할 바 키보드 조절 간격(px). 크기 범위는 prototype.css의 CSS 변수에서 읽는다.
const RESIZE_STEP = 16;
const RESIZE_STEP_LARGE = 64;

// 프리뷰 새 탭과 상태를 주고받는 채널 이름 (같은 출처의 탭끼리만 통신한다)
const PREVIEW_CHANNEL = 'palettekit-preview';
const PREVIEW_DEVICES = ['mobile', 'tablet', 'desktop'];
const PALETTE_KEYS = ['bg', 'surface', 'primary', 'secondary', 'accent', 'muted', 'text', 'onPrimary', 'onAccent'];
const RELOAD_FLASH_MS = 250;

const DEFAULT_BASE = '#3B82F6';
const DEFAULT_RULE = 'complementary';

// AI 채팅 시연용 후보 3개 ("성수동 빈티지 베이커리 카페 랜딩페이지, 아침 느낌"). 실제 AI 응답이 아니다.
const CHAT_CANDIDATES = [
  {
    id: 'a', name: '아침 크림 베이커리', summary: '크림 바탕에 모카 브라운, CTA만 오렌지', category: 'landing',
    palette: { bg: '#FFF6D6', surface: '#FFFFFF', primary: '#8B6B5A', secondary: '#F6D77A', accent: '#E77B2F', muted: '#6B5B4E' },
    rationale: '아침 손님이 많은 베이커리의 따뜻한 인상을 위해 크림 바탕에 모카 브라운을 주조색으로 두고, 레트로 무드의 오렌지를 CTA 버튼에만 작게 써서 시선을 모았습니다. 베이스 2색 + 포인트 1색 원칙을 따랐습니다.',
    sources: [['06-industry-palettes.md', '03 베이커리·브런치'], ['07-mood-two-tones.md', '레트로 ① Cream + Orange']],
    references: [{ name: 'Land-book', host: 'land-book.com', query: 'vintage bakery cafe landing page', reason: '카페·베이커리 랜딩페이지의 히어로 구성과 CTA 위치를 비교해 보세요.' }],
  },
  {
    id: 'b', name: '버터 앤 러스트', summary: '버터 옐로 바탕에 커피 브라운, 붉은 포인트', category: 'landing',
    palette: { bg: '#FBF1D3', surface: '#FFFDF5', primary: '#4B3621', secondary: '#C9A022', accent: '#C8322B', muted: '#6B5B4E' },
    rationale: '레트로 투톤 Butter + Rust를 출발점으로, 로스터리 배색의 커피 브라운을 주조색으로 더해 오래된 빵집 간판 같은 인상을 만들었습니다. 1번보다 대비가 강해 로고·간판형 히어로에 어울립니다.',
    sources: [['07-mood-two-tones.md', '레트로 ⑤ Butter + Rust'], ['06-industry-palettes.md', '04 로스터리']],
    references: [{ name: 'SAVEE', host: 'savee.com', query: 'vintage bakery poster hand drawn', reason: '손글씨·빈티지 일러스트가 들어간 베이커리 무드보드를 모아 보세요.' }],
  },
  {
    id: 'c', name: '브라운 머스타드 레트로', summary: '크림 바탕에 진한 브라운, 머스타드 포인트', category: 'landing',
    palette: { bg: '#F3EAD3', surface: '#FFFBF1', primary: '#4B2F22', secondary: '#B8895A', accent: '#C9A022', muted: '#5E5A52' },
    rationale: '형광색을 피해 달라는 요청에 맞춰 채도를 낮춘 머스타드를 포인트로 쓰고, 진한 브라운으로 무게를 잡았습니다. 가장 차분한 후보입니다.',
    sources: [['07-mood-two-tones.md', '레트로 ③ Brown + Mustard']],
    references: [{ name: 'Godly', host: 'godly.design', query: 'retro cafe website warm brown', reason: '따뜻한 톤의 카페 사이트에서 여백과 사진 배치를 참고하세요.' }],
  },
];

// 앱이 첫 메시지로 보여 주는 질문 템플릿 (AI 호출 없음)
const CHAT_TEMPLATE = [
  '무엇을 만들고 싶으세요? 아래 항목을 참고해 편하게 적어 주세요.',
  '• 무엇: 랜딩페이지 / 대시보드 / 포스터 / 모바일 앱',
  '• 어떤 곳·서비스: 예) 성수동 베이커리 카페',
  '• 느낌: 예) 따뜻한, 빈티지, 아침',
  '• 꼭 쓰거나 피하고 싶은 색: 예) 브랜드색 #8B6B5A, 형광색은 피하기',
];
const CHAT_TEMPLATE_INPUT = '무엇: \n어떤 곳·서비스: \n느낌: \n꼭 쓰거나 피할 색: ';
const CHAT_MAX_CHARS = 1000;
const CHAT_REPLY_MS = 1600;
const CHAT_PROGRESS_MS = 120;
const CHAT_ERROR_WORD = '에러';
const CANDIDATE_LETTERS = ['A', 'B', 'C'];

// ai.html이 처음 보여 줄 대화: 템플릿 → 요청 → 되묻기 → 답 → 후보 추천
const CHAT_DEMO = [
  { role: 'template' },
  { role: 'user', text: '성수동에 있는 빈티지 베이커리 카페 홈페이지를 만들고 싶어요' },
  { role: 'assistant', kind: 'question', text: '좋아요. 분위기를 하나만 더 알려 주세요. 아침의 밝고 따뜻한 느낌인가요, 저녁의 차분한 느낌인가요?' },
  { role: 'user', text: '아침 느낌으로 따뜻하게요. 형광색은 피해 주세요' },
  { role: 'assistant', kind: 'recommendation', text: '따뜻한 아침 분위기로 후보 3개를 만들었어요. 밝기와 포인트 색이 서로 다릅니다.', candidates: CHAT_CANDIDATES },
].map((m, i) => ({ ...m, id: i + 1 }));
const CHAT_DEMO_RECOMMENDATION_ID = CHAT_DEMO.find((m) => m.kind === 'recommendation').id;

// 색상 팝업에 보여 줄 컬러 키트 기본 색 42개 (docs/references/color-kit.md §4)
const KIT_COLORS = [
  ['Black', '#1C1C1C'], ['Charcoal', '#3A3A3A'], ['Grey', '#8E8E8C'], ['Light Grey', '#C9C9C6'], ['Silver', '#BFC1C2'], ['White', '#F5F4F0'],
  ['Ivory', '#F4EFE3'], ['Cream', '#F3EAD3'], ['Oatmeal', '#E3D9C6'], ['Beige', '#D9C9AB'], ['Greige', '#B8B0A6'], ['Champagne', '#E9D8B4'],
  ['Butter', '#F3E3A3'], ['Yellow', '#F4C51A'], ['Mustard', '#C9A022'], ['Gold', '#B8964B'], ['Camel', '#B8895A'], ['Cognac', '#9A5B2E'],
  ['Brown', '#4B2F22'], ['Rust', '#9C4521'], ['Orange', '#E77B2F'], ['Coral', '#EE7B66'], ['Peach', '#F3C0A2'], ['Red', '#C8302B'],
  ['Burgundy', '#6B1F2E'], ['Baby Pink', '#F1C7D0'], ['Hot Pink', '#E0457C'], ['Lavender', '#C5B8DC'], ['Sky Blue', '#A9C9E4'], ['Slate Blue', '#5E7391'],
  ['Cobalt Blue', '#2449A7'], ['Indigo', '#2D3A6F'], ['Navy', '#1D2A47'], ['Teal', '#1E5E62'], ['Mint', '#C3E2D3'], ['Sage', '#A9B79C'],
  ['Lime', '#C6D63A'], ['Kelly Green', '#2E8B4F'], ['Emerald', '#14532D'], ['Forest Green', '#2F4A3A'], ['Olive', '#6B6C3A'], ['Khaki', '#9C9468'],
];

// 조화 규칙별 색상(H) 회전 각도. 실제 엔진이 아니라 프로토타입 시연용 근사 계산이다.
const HARMONY_OFFSETS = {
  complementary: { secondary: 0, accent: 180 },
  analogous: { secondary: 30, accent: -30 },
  triadic: { secondary: 120, accent: 240 },
};

// HTML 편집기에 보여 줄 카테고리별 와이어프레임 코드 (프리뷰와 같은 구조를 요약한 가짜 코드)
const WIREFRAME_HTML = {
  landing: ['<header class="gnb">', '  <a class="logo" href="/">Brand</a>', '  <a class="cta" href="#start">시작하기</a>', '</header>', '<section class="hero">', '  <h1>팀의 색을 한 번에</h1>', '  <p>60-30-10 배색으로 만든 히어로 섹션 예시</p>', '  <a class="btn" href="#start">무료로 시작</a>', '</section>', '<section class="features">', '  <article>피처 카드 1</article>', '  <article>피처 카드 2</article>', '  <article>피처 카드 3</article>', '</section>'],
  dashboard: ['<aside class="sidebar">', '  <a aria-current="page">개요</a>', '  <a>리포트</a>', '</aside>', '<main>', '  <section class="kpis">', '    <div class="kpi">매출 <b>1,240</b></div>', '    <div class="kpi">방문 <b>8,310</b></div>', '    <div class="kpi">전환 <b>3.2%</b></div>', '    <div class="kpi">이탈 <b>41%</b></div>', '  </section>', '  <figure class="chart" aria-label="주간 매출"></figure>', '</main>'],
  poster: ['<article class="poster">  <!-- aspect-ratio: 1 / 1.414 -->', '  <h1>COLOR<br>WEEK<br>2026</h1>', '  <div class="shape" aria-hidden="true"></div>', '  <p class="meta">12.20 SAT · 성수 갤러리</p>', '</article>', '', '@media print {', '  .poster { width: 210mm; height: 297mm; }', '}'],
  mobile: ['<div class="device">  <!-- 375 × 812 -->', '  <div class="status-bar"></div>', '  <header class="app-bar">홈</header>', '  <ul class="stories">…</ul>', '  <ul class="feed">', '    <li>카드</li><li>카드</li><li>카드</li>', '  </ul>', '  <nav class="tab-bar">홈 · 검색 · 저장 · 내 정보</nav>', '  <button class="fab" aria-label="새 글"></button>', '</div>'],
};

// 파일 트리에서 열 수 있는 wiki 문서의 가짜 발췌
const WIKI_FILES = {
  '01-color-rules.md': ['# 배색 기본 원칙', '', '- 60-30-10: 주조색 60 / 보조색 30 / 강조색 10', '- 베이스 2색으로 분위기를 먼저 잡고, 포인트 1색으로 느낌을 바꾼다', '- 포인트 색은 작은 면적, 시선이 가야 할 곳에만', '- 본문 텍스트 대비 4.5:1 이상 (WCAG 2.1 AA)'],
  '05-poster-palettes.md': ['# 포스터 배색 25가지', '', '| # | 조합 | 비율 | 핵심 팁 | 추천 활용 |', '|---|---|---|---|---|', '| 1 | 머스타드 #B0884A / 크림 #F8EEE2 / 블루 #3B71D9 | 40/45/15 | 따뜻한 두 색 사이 하나뿐인 찬색 | 북 커버, 클래식 브랜드 |', '| 3 | 웜그레이 #E3E2DD / 차콜 #3E3D3D / 오렌지 #F55207 | 65/20/15 | 글자·선을 오렌지 한 색으로 | 강연·세미나 |', '…'],
  '06-industry-palettes.md': ['# 업종별 3색 조합 30', '', '## 01. 디저트·카페·베이커리', '- 03 Cream #FFF6D6 · Butter Yellow #F6D77A · Mocha #8B6B5A — 베이커리, 브런치 카페', '- 04 Vanilla Beige #EDE0C8 · Coffee Brown #4B3621 · Apple Red #C8322B — 로스터리', '…'],
  '07-mood-two-tones.md': ['# 무드별 투톤 100', '', '## 18 레트로', '① Cream + Orange · ② Brown + Mint · ③ Brown + Mustard', '④ Teal + Coral · ⑤ Butter + Rust', '', '## 기본 색', 'Cream #F3EAD3 · Orange #E77B2F · Brown #4B2F22 …'],
  '08-design-references.md': ['# 디자인 레퍼런스 사이트', '', '## landing', '- Land-book https://land-book.com/ — 랜딩페이지 갤러리', '- Godly https://godly.design/ — 인터랙션·모션', '', '## poster', '- SAVEE https://savee.com/ — 무드보드', '- Cosmos https://www.cosmos.so/ — 비슷한 무드 넓히기', '', '검색어 = 분야 + 대상 + 표현 (예: vintage bakery poster hand drawn)'],
};

// 스타일 파일 탭 (아래 편집기)
const STYLE_TABS = {
  css: { label: 'tokens.css', icon: ['css', 'C'] },
  scss: { label: '_palette.scss', icon: ['scss', 'S'] },
  tailwind: { label: 'tailwind.css', icon: ['css', 'TW'] },
};

// 분할 바 대상. axis x는 너비, y는 높이를 바꾼다.
// x 대상의 최대값은 프리뷰 최소 너비를, y 대상의 최대값은 아래 편집기 최소 높이를 남기도록 줄어든다.
const RESIZE_TARGETS = {
  sidebar: { axis: 'x', panel: '.ws-sidebar', sizeVar: '--sidebar-width', minVar: '--sidebar-min', maxVar: '--sidebar-max', other: '.ws-editors' },
  editors: { axis: 'x', panel: '.ws-editors', sizeVar: '--editors-width', minVar: '--editors-min', maxVar: '--editors-max', other: '.ws-sidebar' },
  topEditor: { axis: 'y', panel: '.editor-top', sizeVar: '--top-editor-height', minVar: '--editor-min-height', container: '.ws-editors' },
};

// 같은 문서 안의 화면 변화도 View Transition으로 감싼다. 지원하지 않는 브라우저는 바로 바꾼다.
function withTransition(update) {
  if (typeof document.startViewTransition === 'function') {
    document.startViewTransition(update);
  } else {
    update();
  }
}

function markCurrentNav() {
  const file = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.site-header nav a').forEach((a) => {
    if (a.getAttribute('href') === './' + file) {
      a.setAttribute('aria-current', 'page');
    }
  });
}

function toast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  window.setTimeout(() => el.classList.remove('show'), TOAST_MS);
}

function cssPx(name) {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
}

function luminance(hex) {
  const ch = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// 흰색·#0F172A 중 대비가 큰 쪽을 쓰고, 그래도 4.5:1 미만이면 순수 검정을 쓴다.
// 흰색과 순수 검정 중 하나는 어떤 배경에서도 최소 4.58:1이 나온다 (data.md "텍스트 대비 보정").
function textOn(bg) {
  const best = contrast(bg, LIGHT_TEXT) >= contrast(bg, DARK_TEXT) ? LIGHT_TEXT : DARK_TEXT;
  return contrast(bg, best) >= WCAG_MIN ? best : PURE_BLACK;
}

// 보조 텍스트색: 같은 색상(H)에서 명도(L)만 바꿔 배경 대비 4.5:1을 맞춘다.
function mutedOn(bg, muted) {
  const hsl = hexToHsl(muted);
  const step = luminance(bg) > 0.5 ? -MUTED_L_STEP : MUTED_L_STEP;
  let color = muted;
  while (contrast(bg, color) < WCAG_MIN && hsl.l > 0 && hsl.l < 1) {
    hsl.l = Math.min(1, Math.max(0, hsl.l + step));
    color = hslToHex(hsl);
  }
  return color;
}

function hexToHsl(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return { h, s, l };
}

function hslToHex({ h, s, l }) {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x] : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

// 기준색 + 조화 규칙으로 팔레트를 만든다 (시연용). 바탕·보조 텍스트는 기준 색상의 옅은·짙은 톤으로 둔다.
function harmonyPalette(base, rule) {
  const hsl = hexToHsl(base);
  const offsets = HARMONY_OFFSETS[rule];
  const secondary = offsets.secondary === 0
    ? hslToHex({ ...hsl, l: Math.min(0.85, hsl.l + 0.2) })
    : hslToHex({ ...hsl, h: hsl.h + offsets.secondary });
  return {
    bg: hslToHex({ h: hsl.h, s: Math.min(hsl.s, 0.35), l: 0.97 }),
    surface: '#FFFFFF',
    primary: base.toUpperCase(),
    secondary,
    accent: hslToHex({ ...hsl, h: hsl.h + offsets.accent }),
    muted: hslToHex({ h: hsl.h, s: Math.min(hsl.s, 0.15), l: 0.42 }),
  };
}

// 토큰 이름 규칙: CSS --pk-<이름> → SCSS $pk-<이름> → Tailwind v4 --color-brand-<이름> (data.md "프리뷰·코드 토큰 매핑")
function tokenEntries(p) {
  return [['bg', p.bg], ['surface', p.surface], ['primary', p.primary], ['secondary', p.secondary], ['accent', p.accent], ['text', p.text], ['text-muted', p.muted], ['on-primary', p.onPrimary], ['on-accent', p.onAccent]];
}

function styleLines(fmt, p) {
  const tokens = tokenEntries(p);
  if (fmt === 'scss') {
    return tokens.map(([name, hex]) => '$pk-' + name + ': ' + hex + ';').concat(['', '@mixin apply-palette {', '  background: $pk-bg;', '  color: $pk-text;', '}']);
  }
  if (fmt === 'tailwind') {
    return ['@import "tailwindcss";', '', '@theme {'].concat(tokens.map(([name, hex]) => '  --color-brand-' + name + ': ' + hex + ';'), ['}', '', '/* 사용 예: bg-brand-primary text-brand-on-primary */']);
  }
  return [':root {'].concat(tokens.map(([name, hex]) => '  --pk-' + name + ': ' + hex + ';'), ['}']);
}

// 프리뷰 캔버스에 팔레트·카테고리를 칠한다. 작업 공간과 프리뷰 새 탭이 함께 쓴다.
function paintPreview(previewEl, p, category) {
  const vars = { '--pk-bg': p.bg, '--pk-surface': p.surface, '--pk-primary': p.primary, '--pk-secondary': p.secondary, '--pk-accent': p.accent, '--pk-text': p.text, '--pk-text-muted': p.muted, '--pk-on-primary': p.onPrimary, '--pk-on-accent': p.onAccent };
  Object.entries(vars).forEach(([k, v]) => previewEl.style.setProperty(k, v));
  previewEl.querySelectorAll('.wf').forEach((wf) => wf.classList.toggle('active', wf.dataset.wf === category));
  const url = document.getElementById('preview-url');
  if (url) url.textContent = 'Preview: /' + category;
  const ratio = contrast(p.bg, p.text);
  const msg = document.getElementById('contrast-msg');
  if (msg) msg.textContent = '본문 대비 ' + ratio.toFixed(1) + ':1 ' + (ratio >= WCAG_MIN ? '· WCAG AA 통과' : '· 기준 미달');
}

// 새 탭 주소(#c=landing&bg=...)에 담긴 프리뷰 상태를 읽는다. 값이 이상하면 null.
function readPreviewHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  const category = params.get('c');
  if (!WIREFRAME_HTML[category]) return null;
  const p = {};
  for (const key of PALETTE_KEYS) {
    const value = params.get(key);
    if (!HEX_RE.test(value || '')) return null;
    p[key] = value;
  }
  return { category, p };
}

function previewHash(category, p) {
  const params = new URLSearchParams({ c: category });
  PALETTE_KEYS.forEach((key) => params.set(key, p[key]));
  return '#' + params.toString();
}

// 프리뷰 바: 화면 폭 전환, 전체 화면. 작업 공간과 새 탭이 함께 쓴다.
function initPreviewChrome() {
  const stage = document.querySelector('.preview-stage');
  if (!stage) return;
  document.querySelectorAll('[data-device]').forEach((btn) => {
    btn.addEventListener('click', () => withTransition(() => {
      stage.dataset.device = btn.dataset.device;
      document.querySelectorAll('[data-device]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    }));
  });
  const full = document.getElementById('pv-full');
  const frame = document.querySelector('.ws-preview, .pv-page-main');
  if (full && frame && typeof frame.requestFullscreen === 'function') {
    full.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else frame.requestFullscreen();
    });
  } else if (full) {
    full.disabled = true;
  }
}

// 프리뷰 새 탭(preview.html): 주소의 초기 상태를 칠하고, 작업 공간이 보내는 변경을 따라간다.
function initPreviewWindow() {
  if (document.body.dataset.page !== 'preview') return;
  const previewEl = document.getElementById('preview');
  const status = document.getElementById('pv-sync');
  const initial = readPreviewHash();
  if (initial) paintPreview(previewEl, initial.p, initial.category);

  if (!('BroadcastChannel' in window)) {
    status.textContent = '실시간 연동 불가 (이 브라우저는 BroadcastChannel 미지원)';
    return;
  }
  const channel = new BroadcastChannel(PREVIEW_CHANNEL);
  channel.addEventListener('message', (e) => {
    const data = e.data;
    if (!data || data.type !== 'state' || !WIREFRAME_HTML[data.category]) return;
    if (!PALETTE_KEYS.every((key) => HEX_RE.test(data.palette[key] || ''))) return;
    withTransition(() => paintPreview(previewEl, data.palette, data.category));
    status.textContent = '작업 공간과 실시간 연동 중';
  });
  channel.postMessage({ type: 'hello' });
  status.textContent = initial ? '연동 대기 중 (작업 공간 탭이 열려 있어야 합니다)' : '작업 공간 탭에서 열어 주세요';
}

// 탭 키: 'html'(현재 카테고리 HTML), 'wiki:<파일명>'은 위 편집기, 'css' | 'scss' | 'tailwind'는 아래 편집기
function paneOf(key) {
  return STYLE_TABS[key] ? 'bottom' : 'top';
}

function initWorkspace() {
  // 프리뷰 새 탭(preview.html)에도 #preview가 있으므로 작업 공간 여부로 구분한다
  if (!document.querySelector('.workspace')) return;
  const preview = document.getElementById('preview');

  const state = {
    // AI 후보·공유 링크로 적용한 팔레트. 없으면 기준색·조화 규칙에서 계산한다.
    applied: document.body.dataset.palette === 'ai'
      ? { source: 'ai', key: CHAT_DEMO_RECOMMENDATION_ID + ':a', label: CHAT_CANDIDATES[0].name, palette: CHAT_CANDIDATES[0].palette }
      : null,
    base: DEFAULT_BASE,
    rule: DEFAULT_RULE,
    category: DEFAULT_CATEGORY,
    // 프리뷰 안의 방문 기록 (뒤로·앞으로)
    history: [DEFAULT_CATEGORY],
    historyIndex: 0,
    panes: {
      top: { tabs: ['html'], active: 'html' },
      bottom: { tabs: ['css', 'scss', 'tailwind'], active: 'css' },
    },
  };

  const palette = () => normalizePalette(state.applied ? state.applied.palette : harmonyPalette(state.base, state.rule));
  let chat = null;

  const tabInfo = (key) => {
    if (key === 'html') return { label: 'preview/' + state.category + '.html', icon: ['html', 'H'] };
    if (key.startsWith('wiki:')) return { label: 'wiki/' + key.slice('wiki:'.length), icon: ['md', 'M'] };
    return STYLE_TABS[key];
  };

  const tabContent = (key, p) => {
    if (key === 'html') return WIREFRAME_HTML[state.category];
    if (key.startsWith('wiki:')) return WIKI_FILES[key.slice('wiki:'.length)];
    return styleLines(key, p);
  };

  const openTab = (key) => {
    const pane = state.panes[paneOf(key)];
    if (!pane.tabs.includes(key)) pane.tabs.push(key);
    pane.active = key;
  };

  // 닫은 탭이 활성이면 오른쪽(없으면 왼쪽) 탭을 활성화한다
  const closeTab = (key) => {
    const pane = state.panes[paneOf(key)];
    const index = pane.tabs.indexOf(key);
    if (index === -1) return;
    pane.tabs.splice(index, 1);
    if (pane.active === key) {
      pane.active = pane.tabs[index] || pane.tabs[index - 1] || null;
    }
  };

  const renderSwatches = (p) => {
    const list = document.getElementById('swatches');
    list.replaceChildren();
    [['Bg', p.bg], ['Surface', p.surface], ['Primary', p.primary], ['Secondary', p.secondary], ['Accent', p.accent], ['Text', p.text], ['Muted', p.muted]]
      .forEach(([role, hex]) => {
        const li = document.createElement('li');
        const chip = document.createElement('span');
        chip.className = 'chip';
        chip.style.background = hex;
        const roleEl = document.createElement('span');
        roleEl.className = 'role';
        roleEl.textContent = role;
        const hexEl = document.createElement('span');
        hexEl.className = 'hexv';
        hexEl.textContent = hex;
        li.append(chip, roleEl, hexEl);
        list.append(li);
      });
  };

  const channel = 'BroadcastChannel' in window ? new BroadcastChannel(PREVIEW_CHANNEL) : null;
  const broadcast = (p) => {
    if (channel) channel.postMessage({ type: 'state', category: state.category, palette: p });
  };
  if (channel) {
    // 새로 열린 프리뷰 탭이 인사하면 현재 상태를 보낸다
    channel.addEventListener('message', (e) => {
      if (e.data && e.data.type === 'hello') broadcast(palette());
    });
  }

  const renderPreview = (p) => {
    paintPreview(preview, p, state.category);
    document.querySelectorAll('[data-category]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.category === state.category)));
    const back = document.getElementById('pv-back');
    const forward = document.getElementById('pv-forward');
    if (back) back.disabled = state.historyIndex === 0;
    if (forward) forward.disabled = state.historyIndex === state.history.length - 1;
    broadcast(p);
  };

  // 카테고리 이동: 앞으로 기록은 버리고 새 기록을 쌓는다
  const navigate = (category) => {
    if (category === state.category) return;
    state.history = state.history.slice(0, state.historyIndex + 1).concat(category);
    state.historyIndex = state.history.length - 1;
    state.category = category;
  };

  const goHistory = (delta) => {
    const next = state.historyIndex + delta;
    if (next < 0 || next >= state.history.length) return;
    state.historyIndex = next;
    state.category = state.history[next];
    withTransition(renderAll);
  };

  const buildTab = (key, active) => {
    const info = tabInfo(key);
    const tab = document.createElement('div');
    tab.className = 'tab' + (active ? ' active' : '');

    const label = document.createElement('button');
    label.type = 'button';
    label.className = 'tab-label';
    label.setAttribute('aria-pressed', String(active));
    const icon = document.createElement('span');
    icon.className = 'fi ' + info.icon[0];
    icon.textContent = info.icon[1];
    const name = document.createElement('span');
    name.textContent = info.label;
    label.append(icon, name);
    label.addEventListener('click', () => {
      openTab(key);
      renderAll();
    });

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'tab-close';
    close.setAttribute('aria-label', info.label + ' 닫기');
    close.textContent = '×';
    close.addEventListener('click', () => {
      closeTab(key);
      renderAll();
    });

    // 가운데 버튼 클릭으로도 닫는다 (편집기 관례)
    tab.addEventListener('auxclick', (e) => {
      if (e.button !== 1) return;
      closeTab(key);
      renderAll();
    });

    tab.append(label, close);
    return tab;
  };

  const renderPane = (paneName, p) => {
    const pane = state.panes[paneName];
    const tabs = document.getElementById(paneName + '-tabs');
    tabs.replaceChildren(...pane.tabs.map((key) => buildTab(key, key === pane.active)));
    const code = document.getElementById(paneName + '-code');
    const empty = document.getElementById(paneName + '-empty');
    const hasActive = pane.active !== null;
    code.hidden = !hasActive;
    empty.hidden = hasActive;
    code.textContent = hasActive ? tabContent(pane.active, p).join('\n') : '';
  };

  const renderTree = () => {
    const actives = [state.panes.top.active, state.panes.bottom.active];
    document.querySelectorAll('[data-open]').forEach((b) => {
      b.setAttribute('aria-current', String(actives.includes(b.dataset.open)));
    });
    document.querySelectorAll('[data-open="html"] .name').forEach((el) => {
      el.textContent = 'preview/' + state.category + '.html';
    });
  };

  // 팔레트 바 맨 앞의 출처 표시: 색채학 조화 / AI 추천 · 이름 / 공유받은 팔레트
  const renderSource = () => {
    const chip = document.getElementById('palette-source');
    if (!chip) return;
    const source = state.applied ? state.applied.source : 'harmony';
    chip.dataset.source = source;
    chip.textContent = source === 'ai' ? 'AI 추천 · ' + state.applied.label : source === 'shared' ? '공유받은 팔레트' : '색채학 조화';
    const back = document.getElementById('back-to-harmony');
    if (back) back.hidden = !state.applied;
  };

  const renderAll = () => {
    const p = palette();
    renderSource();
    renderSwatches(p);
    renderPreview(p);
    renderPane('top', p);
    renderPane('bottom', p);
    renderTree();
    const copyBtn = document.getElementById('copy-btn');
    if (copyBtn) copyBtn.disabled = state.panes.bottom.active === null;
    if (chat) chat.render(false);
  };

  document.querySelectorAll('[data-category]').forEach((btn) => {
    btn.addEventListener('click', () => {
      withTransition(() => {
        navigate(btn.dataset.category);
        renderAll();
      });
    });
  });

  const back = document.getElementById('pv-back');
  const forward = document.getElementById('pv-forward');
  const reload = document.getElementById('pv-reload');
  const openWindowBtn = document.getElementById('pv-open');
  if (back) back.addEventListener('click', () => goHistory(-1));
  if (forward) forward.addEventListener('click', () => goHistory(1));
  if (reload) {
    reload.addEventListener('click', () => {
      // 프리뷰만 다시 그린다. 실제 페이지를 다시 불러오지 않는다.
      const stage = document.querySelector('.preview-stage');
      stage.classList.add('reloading');
      window.setTimeout(() => {
        stage.classList.remove('reloading');
        renderAll();
      }, RELOAD_FLASH_MS);
    });
  }
  if (openWindowBtn) {
    openWindowBtn.addEventListener('click', () => {
      window.open('./preview.html' + previewHash(state.category, palette()), '_blank', 'noopener');
    });
  }

  document.querySelectorAll('[data-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openTab(btn.dataset.open);
      renderAll();
    });
  });

  document.querySelectorAll('[data-panel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      withTransition(() => {
        document.querySelectorAll('[data-panel]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        document.querySelectorAll('.side-panel').forEach((panel) => panel.classList.toggle('active', panel.id === btn.dataset.panel));
      });
    });
  });

  const copyBtn = document.getElementById('copy-btn');
  if (copyBtn) copyBtn.addEventListener('click', () => toast('코드를 복사했습니다 (프로토타입)'));

  const harmony = document.getElementById('harmony');
  if (harmony) {
    harmony.addEventListener('change', () => withTransition(() => {
      state.rule = harmony.value;
      state.applied = null;
      renderAll();
    }));
  }

  const applyBase = (hex) => {
    state.base = hex.toUpperCase();
    state.applied = null;
    const input = document.getElementById('base-hex');
    if (input) input.value = state.base;
    const chip = document.getElementById('base-chip');
    if (chip) chip.style.background = state.base;
    withTransition(renderAll);
  };

  const genBtn = document.getElementById('gen-btn');
  if (genBtn) {
    genBtn.addEventListener('click', () => {
      const value = document.getElementById('base-hex').value.trim();
      const msg = document.getElementById('hex-msg');
      if (!HEX_RE.test(value)) {
        msg.textContent = 'HEX 형식이 아닙니다. 예: #3B82F6';
        msg.classList.add('error');
        return;
      }
      msg.textContent = '#RRGGBB 형식';
      msg.classList.remove('error');
      applyBase(value);
    });
  }

  const backBtn = document.getElementById('back-to-harmony');
  if (backBtn) {
    backBtn.addEventListener('click', () => withTransition(() => {
      state.applied = null;
      renderAll();
    }));
  }

  // 공유 링크: 카테고리와 색 HEX만 주소 해시에 담는다. 대화·근거·키워드는 넣지 않는다.
  const shareBtn = document.getElementById('share-btn');
  if (shareBtn) {
    shareBtn.addEventListener('click', () => {
      const url = new URL('./studio.html' + previewHash(state.category, palette()), location.href).href;
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(url).then(
          () => toast('공유 링크를 복사했습니다. 카테고리와 색 HEX만 담겨 있습니다.'),
          () => toast('클립보드에 쓰지 못했습니다 (프로토타입)'),
        );
      } else {
        toast('파일로 열면 복사할 수 없습니다. 로컬 서버로 열어 주세요 (프로토타입)');
      }
    });
  }

  // 공유 링크로 열렸으면 해시를 검증해 적용하고 주소에서 지운다. 처음 열 때만 읽는다.
  if (location.hash.length > 1) {
    const shared = readPreviewHash();
    if (shared) {
      state.applied = { source: 'shared', key: null, label: '', palette: shared.p };
      state.category = shared.category;
      state.history = [shared.category];
      toast('공유받은 팔레트를 적용했습니다');
    } else {
      toast('공유 링크 형식이 올바르지 않아 기본 팔레트로 시작합니다');
    }
    history.replaceState(null, '', location.pathname + location.search);
  }

  chat = initChat({
    normalize: normalizePalette,
    appliedKey: () => (state.applied ? state.applied.key : null),
    apply: (candidate) => withTransition(() => {
      state.applied = { source: 'ai', key: candidate.key, label: candidate.name, palette: candidate.palette };
      navigate(candidate.category);
      renderAll();
    }),
    openWiki: (fileName) => {
      openTab('wiki:' + fileName);
      renderAll();
    },
  });

  initColorPicker(applyBase);
  renderAll();
}

// 텍스트 색은 받은 값을 쓰지 않고 바탕에서 다시 계산한다 (AI 후보·공유 링크도 같다)
function normalizePalette(p) {
  return { ...p, muted: mutedOn(p.bg, p.muted), text: textOn(p.bg), onPrimary: textOn(p.primary), onAccent: textOn(p.accent) };
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// AI 채팅 패널. 실제 AI 호출 없이 정해진 답을 보여 준다. 대화는 메모리에만 있고 새로고침하면 사라진다.
// 메시지에 '에러'를 넣으면 응답 검증 실패 안내를 볼 수 있다.
function initChat(hooks) {
  const log = document.getElementById('chat-log');
  if (!log) return null;
  const input = document.getElementById('chat-input');
  const sendBtn = document.getElementById('chat-send');
  const stopBtn = document.getElementById('chat-stop');
  const count = document.getElementById('chat-count');
  const status = document.getElementById('chat-status');

  const chat = { messages: CHAT_DEMO.slice(), waiting: null, nextId: CHAT_DEMO.length + 1, openDetails: new Set() };
  const newId = () => chat.nextId++;

  const updateCount = () => {
    count.textContent = input.value.length + ' / ' + CHAT_MAX_CHARS;
  };

  const swatchList = (palette) => {
    const p = hooks.normalize(palette);
    const list = el('ul', 'cand-swatches');
    list.setAttribute('aria-label', '팔레트 7색');
    [['Bg', p.bg], ['Surface', p.surface], ['Primary', p.primary], ['Secondary', p.secondary], ['Accent', p.accent], ['Text', p.text], ['Muted', p.muted]]
      .forEach(([role, hex]) => {
        const li = el('li');
        const chip = el('span', 'chip');
        chip.style.background = hex;
        li.append(chip, el('span', 'role', role), el('span', 'hexv', hex));
        list.append(li);
      });
    return list;
  };

  const candidateCard = (messageId, candidate, index) => {
    const key = messageId + ':' + candidate.id;
    const applied = hooks.appliedKey() === key;
    const card = el('article', 'cand' + (applied ? ' applied' : ''));
    const title = CANDIDATE_LETTERS[index] + ' · ' + candidate.name;
    card.setAttribute('aria-label', '후보 ' + title);

    const head = el('header', 'cand-head');
    head.append(el('strong', '', title));
    const applyBtn = el('button', 'ws-btn' + (applied ? '' : ' action'), applied ? '적용됨' : '적용');
    applyBtn.type = 'button';
    applyBtn.disabled = applied;
    applyBtn.addEventListener('click', () => hooks.apply({ ...candidate, key }));
    head.append(applyBtn);

    const details = el('details', 'cand-detail');
    details.open = chat.openDetails.has(key);
    details.addEventListener('toggle', () => {
      if (details.open) chat.openDetails.add(key);
      else chat.openDetails.delete(key);
    });
    details.append(el('summary', '', '근거 보기'), el('h4', '', '추천 근거'), el('p', '', candidate.rationale), el('h4', '', '참고한 배색 사례'));
    const sources = el('ul');
    candidate.sources.forEach(([fileName, label]) => {
      const li = el('li');
      const link = el('button', 'ws-link', fileName);
      link.type = 'button';
      link.addEventListener('click', () => hooks.openWiki(fileName));
      li.append(link, document.createTextNode(' · ' + label));
      sources.append(li);
    });
    details.append(sources, el('h4', '', '더 찾아볼 레퍼런스'));
    candidate.references.forEach((ref) => {
      const box = el('div', 'ref');
      box.append(el('strong', '', ref.name), document.createTextNode(' · ' + ref.host), el('p', '', ref.reason), el('span', 'q', ref.query));
      const row = el('div', 'row');
      const open = el('button', 'ws-link', '사이트 열기 ↗');
      open.type = 'button';
      open.addEventListener('click', () => toast('실제 앱에서는 새 탭으로 사이트를 엽니다 (noopener)'));
      const copy = el('button', 'ws-link', '검색어 복사');
      copy.type = 'button';
      copy.addEventListener('click', () => toast('검색어를 복사했습니다 (프로토타입)'));
      row.append(open, copy);
      box.append(row);
      details.append(box);
    });

    card.append(head, el('p', 'cand-sum', candidate.summary), swatchList(candidate.palette), details);
    return card;
  };

  const messageNode = (m) => {
    if (m.role === 'template') {
      const box = el('div', 'msg ai template');
      CHAT_TEMPLATE.forEach((line) => box.append(el('p', '', line)));
      const fill = el('button', 'ws-link', '템플릿 넣기');
      fill.type = 'button';
      fill.addEventListener('click', () => {
        input.value = CHAT_TEMPLATE_INPUT;
        updateCount();
        input.focus();
      });
      box.append(fill);
      return box;
    }
    if (m.role === 'user') return el('div', 'msg user', m.text);
    if (m.role === 'notice') {
      const box = el('div', 'msg notice' + (m.retry ? ' error' : ''));
      box.append(el('p', '', m.text));
      if (m.retry) {
        const retry = el('button', 'ws-btn', '다시 시도');
        retry.type = 'button';
        retry.addEventListener('click', () => {
          chat.messages = chat.messages.filter((x) => x !== m);
          startReply(true);
        });
        box.append(retry);
      }
      return box;
    }
    const box = el('div', 'msg ai');
    if (m.kind === 'question') box.append(el('span', 'msg-tag', '질문'));
    box.append(el('p', '', m.text));
    if (m.kind === 'recommendation') {
      const cards = el('div', 'cand-list');
      m.candidates.forEach((c, i) => cards.append(candidateCard(m.id, c, i)));
      box.append(cards);
    }
    return box;
  };

  // 디자인팀 역할 진행 (가짜): 받은 글자 수에 따라 역할이 바뀐다
  const ROLES = ['아트 디렉터', '컬러 디자이너', '접근성 검수'];
  const ROLE_STEP_CHARS = 800;
  const pendingText = () => {
    const role = ROLES[Math.min(ROLES.length - 1, Math.floor(chat.waiting.received / ROLE_STEP_CHARS))];
    return '디자인팀 · ' + role + ' 작업 중… (' + chat.waiting.received + '자 수신)';
  };

  const render = (scroll) => {
    const nodes = chat.messages.map(messageNode);
    if (chat.waiting) {
      const pending = el('div', 'msg ai pending', pendingText());
      pending.id = 'chat-pending';
      nodes.push(pending);
    }
    log.replaceChildren(...nodes);
    sendBtn.hidden = Boolean(chat.waiting);
    stopBtn.hidden = !chat.waiting;
    input.disabled = Boolean(chat.waiting);
    status.textContent = chat.waiting ? '응답을 기다리는 중' : '';
    if (scroll) log.scrollTop = log.scrollHeight;
  };

  const lastUserText = () => {
    const users = chat.messages.filter((m) => m.role === 'user');
    return users.length ? users[users.length - 1].text : '';
  };

  // 되묻기를 한 번도 안 했으면 되묻고, 그다음부터는 후보를 낸다
  const replyFor = (text, retrying) => {
    if (!retrying && text.includes(CHAT_ERROR_WORD)) {
      return { id: newId(), role: 'notice', retry: true, text: '응답을 읽지 못했습니다 (JSON 검증 실패). 같은 대화로 다시 시도할 수 있습니다.' };
    }
    const asked = chat.messages.some((m) => m.kind === 'question' || m.kind === 'recommendation');
    if (!asked) {
      return { id: newId(), role: 'assistant', kind: 'question', text: '어떤 화면에 쓸 팔레트인가요? 랜딩페이지·대시보드·포스터·모바일 앱 중에서 알려 주세요.' };
    }
    return { id: newId(), role: 'assistant', kind: 'recommendation', text: '말씀하신 방향으로 후보를 만들었어요. 마음에 드는 후보를 적용해 보세요.', candidates: CHAT_CANDIDATES };
  };

  const stopWaiting = () => {
    window.clearInterval(chat.waiting.timer);
    window.clearTimeout(chat.waiting.done);
    chat.waiting = null;
  };

  const startReply = (retrying) => {
    const text = lastUserText();
    chat.waiting = { received: 0 };
    chat.waiting.timer = window.setInterval(() => {
      chat.waiting.received += 37;
      const pending = document.getElementById('chat-pending');
      if (pending) pending.textContent = pendingText();
    }, CHAT_PROGRESS_MS);
    chat.waiting.done = window.setTimeout(() => {
      stopWaiting();
      chat.messages.push(replyFor(text, retrying));
      render(true);
    }, CHAT_REPLY_MS);
    render(true);
  };

  const send = () => {
    const text = input.value.trim();
    if (!text || chat.waiting) return;
    chat.messages.push({ id: newId(), role: 'user', text });
    input.value = '';
    updateCount();
    startReply(false);
  };

  sendBtn.addEventListener('click', send);
  stopBtn.addEventListener('click', () => {
    stopWaiting();
    chat.messages.push({ id: newId(), role: 'notice', text: '중지했습니다. 보낸 메시지는 남아 있어요.' });
    render(true);
    input.focus();
  });
  // Enter는 보내기, Shift+Enter는 줄바꿈. 한글 조합 중 Enter는 보내지 않는다.
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    e.preventDefault();
    send();
  });
  input.addEventListener('input', updateCount);
  document.getElementById('chat-new').addEventListener('click', () => {
    if (chat.waiting) stopWaiting();
    chat.messages = [{ id: newId(), role: 'template' }];
    chat.openDetails.clear();
    render(true);
    toast('대화를 지웠습니다. 대화는 메모리에만 있었습니다.');
  });

  updateCount();
  render(true);
  return { render };
}

// 기준색 입력란·색 칩을 누르면 여는 색상 팝업. popover 속성으로 바깥 클릭·Esc 닫기를 브라우저에 맡긴다.
function initColorPicker(onPick) {
  const popover = document.getElementById('color-popover');
  const input = document.getElementById('base-hex');
  const chip = document.getElementById('base-chip');
  if (!popover || !input || !chip || typeof popover.showPopover !== 'function') return;

  const grid = document.getElementById('cp-grid');
  const native = document.getElementById('cp-native');
  const previewEl = document.getElementById('cp-preview');
  const hexEl = document.getElementById('cp-hex');
  const nameEl = document.getElementById('cp-name');
  const POPOVER_GAP = 6;

  const sync = () => {
    const hex = HEX_RE.test(input.value.trim()) ? input.value.trim().toUpperCase() : DEFAULT_BASE;
    const kit = KIT_COLORS.find(([, h]) => h === hex);
    previewEl.style.background = hex;
    hexEl.textContent = hex;
    nameEl.textContent = kit ? '컬러 키트 · ' + kit[0] : '직접 입력한 색';
    native.value = hex.toLowerCase();
    grid.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hex === hex)));
  };

  KIT_COLORS.forEach(([name, hex]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cp-swatch';
    btn.dataset.hex = hex;
    btn.style.background = hex;
    btn.title = name + ' ' + hex;
    btn.setAttribute('aria-label', name + ' ' + hex);
    btn.addEventListener('click', () => {
      onPick(hex);
      sync();
    });
    grid.append(btn);
  });

  native.addEventListener('input', () => {
    onPick(native.value);
    sync();
  });

  // 팝업은 최상위 레이어에 뜨므로 입력란 아래 위치를 직접 계산한다
  const place = () => {
    const rect = input.getBoundingClientRect();
    const maxLeft = window.innerWidth - popover.offsetWidth - POPOVER_GAP;
    popover.style.top = rect.bottom + POPOVER_GAP + 'px';
    popover.style.left = Math.max(POPOVER_GAP, Math.min(rect.left - chip.offsetWidth, maxLeft)) + 'px';
  };

  const open = () => {
    if (popover.matches(':popover-open')) return;
    sync();
    popover.showPopover();
    place();
  };

  input.addEventListener('click', open);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && e.altKey) {
      e.preventDefault();
      open();
    }
  });
  chip.addEventListener('click', open);
  popover.addEventListener('toggle', (e) => {
    const isOpen = e.newState === 'open';
    input.setAttribute('aria-expanded', String(isOpen));
    chip.setAttribute('aria-expanded', String(isOpen));
  });
  document.getElementById('cp-close').addEventListener('click', () => popover.hidePopover());
  window.addEventListener('resize', () => {
    if (popover.matches(':popover-open')) place();
  });
}

// 사이드바 | 편집기 | 프리뷰 경계(세로 바)와 위·아래 편집기 경계(가로 바)의 분할 바
function initResizers() {
  const ws = document.querySelector('.workspace');
  if (!ws) return;

  const sizeOf = (el, axis) => (axis === 'x' ? el.getBoundingClientRect().width : el.getBoundingClientRect().height);

  const limits = (target) => {
    const min = cssPx(target.minVar);
    let max;
    if (target.axis === 'x') {
      const fixed = ws.querySelector('.ws-rail').offsetWidth
        + cssPx('--gutter-width') * 2
        + cssPx('--preview-min')
        + ws.querySelector(target.other).offsetWidth;
      max = Math.min(cssPx(target.maxVar), ws.clientWidth - fixed);
    } else {
      const container = ws.querySelector(target.container);
      max = container.clientHeight - cssPx('--gutter-width') - cssPx('--editor-min-height');
    }
    return { min, max: Math.max(min, max) };
  };

  const describe = (gutter, target) => {
    const { min, max } = limits(target);
    gutter.setAttribute('aria-valuemin', String(Math.round(min)));
    gutter.setAttribute('aria-valuemax', String(Math.round(max)));
    gutter.setAttribute('aria-valuenow', String(Math.round(sizeOf(ws.querySelector(target.panel), target.axis))));
  };

  // 조절한 크기를 화면 설정으로 저장한다. 저장소를 쓸 수 없는 환경이면 저장 없이 동작한다.
  const loadLayout = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(LAYOUT_STORAGE_KEY) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  };
  const saveLayout = () => {
    const layout = {};
    Object.values(RESIZE_TARGETS).forEach((target) => {
      const value = parseFloat(ws.style.getPropertyValue(target.sizeVar));
      if (Number.isFinite(value)) layout[target.sizeVar] = value;
    });
    try {
      localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(layout));
    } catch {
      // 저장소 접근이 막힌 환경(시크릿 모드 등)에서는 기억하지 않는다
    }
  };

  const setSize = (gutter, target, px, persist = true) => {
    const { min, max } = limits(target);
    ws.style.setProperty(target.sizeVar, Math.min(max, Math.max(min, px)) + 'px');
    describe(gutter, target);
    if (persist) saveLayout();
  };

  const gutters = [...ws.querySelectorAll('[data-resize]')];

  gutters.forEach((gutter) => {
    const target = RESIZE_TARGETS[gutter.dataset.resize];
    const panel = ws.querySelector(target.panel);
    const pointerPos = (e) => (target.axis === 'x' ? e.clientX : e.clientY);
    const keys = target.axis === 'x' ? { less: 'ArrowLeft', more: 'ArrowRight' } : { less: 'ArrowUp', more: 'ArrowDown' };

    gutter.addEventListener('pointerdown', (e) => {
      const start = pointerPos(e);
      const startSize = sizeOf(panel, target.axis);
      gutter.setPointerCapture(e.pointerId);
      gutter.classList.add('dragging');
      document.body.dataset.resizing = target.axis;

      const onMove = (ev) => setSize(gutter, target, startSize + (pointerPos(ev) - start));
      const onUp = () => {
        gutter.classList.remove('dragging');
        delete document.body.dataset.resizing;
        gutter.removeEventListener('pointermove', onMove);
        gutter.removeEventListener('pointerup', onUp);
        gutter.removeEventListener('pointercancel', onUp);
      };
      gutter.addEventListener('pointermove', onMove);
      gutter.addEventListener('pointerup', onUp);
      gutter.addEventListener('pointercancel', onUp);
    });

    gutter.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? RESIZE_STEP_LARGE : RESIZE_STEP;
      const current = sizeOf(panel, target.axis);
      const { min, max } = limits(target);
      const next = { [keys.less]: current - step, [keys.more]: current + step, Home: min, End: max }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      setSize(gutter, target, next);
    });

    // 더블클릭하면 CSS 기본 크기로 되돌린다
    gutter.addEventListener('dblclick', () => {
      ws.style.removeProperty(target.sizeVar);
      describe(gutter, target);
      saveLayout();
    });

    describe(gutter, target);
  });

  // 저장해 둔 크기를 복원한다. 숫자가 아니면 무시하고, 범위 밖이면 범위 안으로 맞춘다.
  const saved = loadLayout();
  gutters.forEach((gutter) => {
    const target = RESIZE_TARGETS[gutter.dataset.resize];
    const value = saved[target.sizeVar];
    if (typeof value === 'number' && Number.isFinite(value)) setSize(gutter, target, value, false);
  });

  // 창 크기가 바뀌면 지정한 크기를 새 범위 안으로 다시 맞춘다
  window.addEventListener('resize', () => {
    gutters.forEach((gutter) => {
      const target = RESIZE_TARGETS[gutter.dataset.resize];
      if (ws.style.getPropertyValue(target.sizeVar)) {
        setSize(gutter, target, sizeOf(ws.querySelector(target.panel), target.axis), false);
      } else {
        describe(gutter, target);
      }
    });
  });
}

function initScaffold() {
  const start = document.getElementById('scaffold-start');
  if (!start) return;
  const $ = (id) => document.getElementById(id);
  const timers = [];
  const clear = () => timers.splice(0).forEach((t) => window.clearTimeout(t));
  const show = (id, visible) => { $(id).hidden = !visible; };
  const setStep = (label, pct) => {
    $('scaffold-step').textContent = label;
    $('scaffold-bar').setAttribute('aria-valuenow', String(pct));
    $('scaffold-bar').firstElementChild.style.width = pct + '%';
  };
  const run = () => {
    clear();
    start.disabled = true;
    ['scaffold-failed', 'scaffold-done'].forEach((id) => show(id, false));
    show('scaffold-progress', true);
    const fail = $('scaffold-fail').checked;
    const steps = fail
      ? [['요청 중', 10], ['UI 디자이너 · 응답 2,140자', 35]]
      : [['요청 중', 10], ['UI 디자이너 · 응답 3,480자', 40], ['프론트 개발자 · 응답 9,920자', 60], ['접근성 검수 중', 80], ['ZIP 만드는 중', 90]];
    steps.forEach(([label, pct], i) => timers.push(window.setTimeout(() => setStep(label, pct), i * SCAFFOLD_STEP_MS)));
    timers.push(window.setTimeout(() => {
      show('scaffold-progress', false);
      start.disabled = false;
      show(fail ? 'scaffold-failed' : 'scaffold-done', true);
    }, steps.length * SCAFFOLD_STEP_MS));
  };
  start.addEventListener('click', run);
  $('scaffold-retry').addEventListener('click', run);
  $('scaffold-static').addEventListener('click', () => {
    show('scaffold-failed', false);
    show('scaffold-done', true);
    toast('AI 없이 palettekit-starter.zip을 내려받았습니다 (가짜)');
  });
  $('scaffold-stop').addEventListener('click', () => {
    clear();
    show('scaffold-progress', false);
    start.disabled = false;
    show('scaffold-failed', true);
  });
}

function initToasts() {
  document.querySelectorAll('[data-toast]').forEach((btn) => {
    btn.addEventListener('click', () => toast(btn.dataset.toast));
  });
}

markCurrentNav();
initToasts();
initWorkspace();
initPreviewChrome();
initPreviewWindow();
initResizers();
initScaffold();
