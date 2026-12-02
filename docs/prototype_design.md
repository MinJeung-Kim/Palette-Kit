# 🛠️ PaletteKit — 프로토타입 상세 설계 및 구현 명세서

- **아키텍처 기준:** Zero-Backend, 100% Client-Side, BYOK 전용 (Claude / OpenAI / Gemini 직접 연동)
- **프론트엔드 스택:** React 18+, TypeScript, SCSS (CSS Modules + 디자인 토큰), Zustand, JSZip
- **목표:** 별도 서버 구축 없이 로컬 폴더 연결(`wiki/` 시딩 및 읽기) → 컬러 추천 & 실시간 프리뷰/코드 추출 → 로컬 `src/` 프로토타입 자동 생성까지 이어지는 MVP 프로토타입 구현

---

## 1. UI/UX 3단 워크스페이스 레이아웃 설계

디자이너와 개발자가 단일 화면에서 컬러 선택부터 로컬 프로젝트 스캐폴딩까지 완료할 수 있도록 **3단 워크스페이스(3-Pane Studio Layout)**로 구성합니다.

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ [🎨 PaletteKit]   카테고리: [랜딩페이지▾] [대시보드] [포스터] [모바일앱]   [🔑 API 키] [📂 폴더연결] │
├───────────────────────┬──────────────────────────────────────────┬─────────────────────┤
│  1. 좌측 제어 패널    │           2. 중앙 실시간 프리뷰          │  3. 우측 코드/생성   │
│  (Control & Wiki)     │            (Live Preview Canvas)         │  (Code & Scaffold)  │
│                       │                                          │                     │
│  [컬러 생성 모드]     │  ┌────────────────────────────────────┐  │  [CSS] [SCSS] [TW]  │
│  ○ 수학적 조화 (0ms)  │  │                                    │  │  ┌───────────────┐  │
│  ● AI + Wiki 추천     │  │   선택한 카테고리의 와이어프레임   │  │  │ :root {       │  │
│                       │  │   실시간 컬러 토큰 바인딩 영역     │  │  │   --pk-bg:... │  │
│  [기준 색상 / 키워드] │  │   (60-30-10 비율 자동 적용)        │  │  │ }             │  │
│  [#3B82F6] [핀테크]   │  │                                    │  │  └───────────────┘  │
│  [✨ 팔레트 추천]     │  │   [WCAG 4.5:1 명도 대비 자동 검증] │  │  [📋 코드 복사]     │
│                       │  │                                    │  ├─────────────────────┤
│  [현재 팔레트 (5색)]  │  └────────────────────────────────────┘  │  [🚀 프로토타입 생성]│
│  ■ Primary   #3B82F6  │                                          │  프레임워크: [React▾] │
│  ■ Secondary #6366F1  │  💡 AI 추천 근거 (Wiki 참조 내역):      │  스타일링:   [SCSS▾]  │
│  ■ Accent    #F59E0B  │  "wiki/02-ui-rules.md의 금융 신뢰감     │  [⚡ 로컬 폴더에 생성]│
│  ■ Bg        #F8FAFC  │   원칙에 따라 블루 계열과..."            │                     │
│  ■ Text      #0F172A  │                                          │                     │
└───────────────────────┴──────────────────────────────────────────┴─────────────────────┘
```

### 핵심 인터랙션 플로우
1. **초기 진입 상태:** API 키나 로컬 폴더가 없어도 기본 팔레트와 **수학적 조화(보색/유사색/3원색)** 모드로 즉시 프리뷰와 CSS 복사를 체험할 수 있습니다.
2. **로컬 폴더 연결 (`[📂 폴더연결]`):** 클릭 시 `window.showDirectoryPicker()`가 열리며, 선택한 디렉토리 내에 `wiki/` 폴더가 없으면 기본 디자인 규칙 `.md` 파일 4종을 자동 생성(Seeding)합니다.
3. **BYOK API 키 설정 (`[🔑 API 키]`):** Claude, OpenAI, Gemini 중 선택 후 키 입력 시 `sessionStorage`(새로고침 유지)에 저장되며, 이후 **AI + Wiki 추천** 및 **로컬 프로토타입 생성** 버튼이 활성화됩니다.

---

## 2. 핵심 데이터 모델 (`src/types/palettekit.ts`)

```typescript
export type DesignCategory = 'landing' | 'dashboard' | 'poster' | 'mobile';
export type TargetFramework = 'react' | 'vue' | 'vanilla';
export type TargetStyling = 'scss' | 'tailwind' | 'css';
export type AIProvider = 'anthropic' | 'openai' | 'gemini';
export type HarmonyRule = 'complementary' | 'analogous' | 'triadic';

export interface ColorPalette {
  primary: string;      // 30% 보조/브랜드 핵심색
  secondary: string;    // 서브 강조색
  accent: string;       // 10% CTA/포인트 강조색
  background: string;   // 60% 메인 배경색
  surface: string;      // 카드/모달 배경색
  textPrimary: string;  // WCAG 4.5:1 자동 보정된 주 텍스트색
  textMuted: string;    // 보조 텍스트색
  rationale?: string;   // AI + Wiki 추천 시 선정 근거
}

export interface ProjectScaffoldSpec {
  category: DesignCategory;
  framework: TargetFramework;
  styling: TargetStyling;
  palette: ColorPalette;
  customPrompt?: string;
}

export interface GeneratedFile {
  path: string;         // 예: "src/components/HeroSection.tsx"
  content: string;
}
```

---

## 3. 프론트엔드 디렉토리 및 모듈 구조

```text
palettekit/
├── index.html
├── package.json
├── vite.config.ts
└── src/
    ├── types/
    │   └── palettekit.ts           # 전역 타입 및 인터페이스
    ├── store/
    │   └── useStudioStore.ts       # Zustand 상태 관리 (팔레트, 카테고리, 폴더 핸들, 키 상태)
    ├── core/
    │   ├── colorEngine.ts          # 색채학 알고리즘 + WCAG 2.1 명도 대비 자동 보정
    │   ├── wikiRagEngine.ts        # 로컬 wiki/*.md 시딩, 스캔, 토큰 예산 내 컨텍스트 조립
    │   ├── codeExporter.ts         # 실시간 CSS / SCSS / Tailwind 코드 변환기
    │   ├── fsWriter.ts             # File System Access API 쓰기 + JSZip 폴백 엔진
    │   ├── templates.ts            # AI 토큰 절약용 정적 보일러플레이트(package.json 등)
    │   └── apiKeyVault.ts          # sessionStorage + 선택적 AES-GCM 암호화 키 관리
    ├── adapters/
    │   ├── aiAdapter.ts            # 통합 AI 호출 인터페이스 & JSON 파서
    │   ├── claudeAdapter.ts        # Anthropic Claude Direct CORS 어댑터
    │   ├── openaiAdapter.ts        # OpenAI Direct 어댑터
    │   └── geminiAdapter.ts        # Google Gemini Direct 어댑터
    ├── components/
    │   ├── Header/                 # 상단 카테고리 탭, API 키 모달 트리거, 폴더 연결 상태
    │   ├── ControlPanel/           # 컬러 모드 전환, 기준색 피커, 5색 스와치 미세 조정
    │   ├── PreviewCanvas/          # 4종 카테고리 와이어프레임 실시간 CSS 변수 주입기
    │   ├── CodePanel/              # CSS/SCSS/Tailwind 코드 뷰어 & 원클릭 복사
    │   └── ScaffoldModal/          # 프레임워크/스타일 선택 및 로컬 파일 생성 진행률 표시
    └── styles/
        ├── _variables.scss         # Studio 자체 다크 UI 디자인 토큰
        ├── _mixins.scss            # 레이아웃 및 스크롤바 믹스인
        └── global.scss
```

---

## 4. 4대 핵심 모듈 구현 상세 스펙

### 4.1 로컬 `wiki/` RAG 엔진 (`src/core/wikiRagEngine.ts`)
- **초기 시딩 (`seedDefaultWiki`):** 빈 프로젝트 폴더 연결 시 `wiki/` 디렉토리를 생성하고 기본 디자인 규칙 4종(`01-color-rules.md`, `02-ui-dashboard.md`, `03-landing-conversion.md`, `04-poster-typography.md`)을 자동 기록합니다.
- **컨텍스트 조립 (`buildWikiContext`):** `wiki/` 내 모든 `.md` 파일을 비동기로 읽어 현재 선택된 `category` 키워드가 포함된 문서를 최상단으로 우선 정렬한 뒤, 최대 `24,000자` 예산 내에서 `<design_wiki>` XML 태그로 묶어 AI 프롬프트에 주입합니다.

### 4.2 하이브리드 컬러 & WCAG 보정 엔진 (`src/core/colorEngine.ts`)
- **수학적 조화 생성 (`generateMathPalette`):** 기준 HEX 색상을 HSL로 변환한 뒤 보색(`+180°`), 유사색(`±30°`), 3원색(`+120°, +240°`) 공식을 적용해 60-30-10 팔레트를 즉시 산출합니다.
- **WCAG 2.1 자동 가드레일 (`enforceContrast`):** 수학으로 생성했든 AI가 추천했든 최종 반환 직전에 `background` 및 `primary` 색상의 상대 휘도(Relative Luminance)를 계산하여, 명도 대비가 `4.5:1` 미만일 경우 `textPrimary`를 `#FFFFFF` 또는 `#0F172A`로 강제 교정합니다.

### 4.3 실시간 프리뷰 CSS 변수 바인딩 (`PreviewCanvas`)
프리뷰 영역의 루트 `div`에 상태값(`palette`)을 인라인 CSS Custom Properties로 직접 바인딩하여 리렌더링 부하 없이 60fps의 부드러운 색상 전환을 구현합니다.

```tsx
const previewStyle = {
  '--pk-primary': palette.primary,
  '--pk-secondary': palette.secondary,
  '--pk-accent': palette.accent,
  '--pk-bg': palette.background,
  '--pk-surface': palette.surface,
  '--pk-text': palette.textPrimary,
  '--pk-text-muted': palette.textMuted,
} as React.CSSProperties;
```

### 4.4 토큰 절약형 로컬 프로젝트 스캐폴딩 (`fsWriter.ts` + `templates.ts`)
- **보일러플레이트 분리:** `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`은 AI가 생성하지 않고 `templates.ts`에 내장된 검증된 정적 문자열을 로컬에 즉시 기록합니다.
- **AI 생성 범위 제한:** AI에게는 오직 `src/App.tsx`(또는 `App.vue`), `src/styles/_theme.scss`, 그리고 핵심 UI 컴포넌트 2~3개만 JSON 배열로 생성하도록 요청하여 토큰 절약과 실행 안정성을 확보합니다.

---

## 5. 프로토타입 개발 로드맵 (4단계 스프린트)

| 단계 | 구현 목표 | 핵심 산출물 |
| :--- | :--- | :--- |
| **Step 1 (기반 구축)** | 프로젝트 셋업 및 컬러/코드 엔진 구현 | `colorEngine.ts`, `codeExporter.ts`, 4종 카테고리 와이어프레임 프리뷰 UI (오프라인 동작 완성) |
| **Step 2 (로컬 파일 연동)** | 브라우저 로컬 디렉토리 읽기/쓰기 구축 | `fsWriter.ts`, `wikiRagEngine.ts` (`wiki/` 자동 시딩 및 `.md` 파싱) |
| **Step 3 (BYOK AI 연동)** | 멀티 AI 어댑터 및 키 보안 저장소 연결 | `apiKeyVault.ts`, `claudeAdapter.ts`, `openaiAdapter.ts`, `geminiAdapter.ts` |
| **Step 4 (프로토타입 생성)** | AI 코드 생성 파이프라인 및 AWS 배포 | `templates.ts`, `ScaffoldModal`, AWS S3 + CloudFront HTTPS 배포 |
