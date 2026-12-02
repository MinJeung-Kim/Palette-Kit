# 🎨 PaletteKit — 시스템 아키텍처 및 상세 기술 설계 문서

- **아키텍처:** Zero-Backend / BYOK 전용 / 로컬 `wiki/` RAG 아키텍처
- **프로젝트명 의미:** **Palette(컬러 팔레트)** + **Starter Kit(스타터 킷)** — 디자인 목적에 맞는 컬러 조합을 추천받는 즉시 로컬 환경에 실행 가능한 프로젝트 코드 뼈대를 조립해 주는 개발자/디자이너용 워크스페이스
- **기술 스택:** React 18+, TypeScript, SCSS, Zustand, Web File System Access API, JSZip
- **배포 인프라:** AWS (Amazon S3 + Amazon CloudFront + ACM + Route 53)

---

## 1. 전체 시스템 아키텍처 (Zero-Backend Stateless)

본 시스템은 백엔드 컴퓨팅 서버나 별도의 벡터 DB(RAG 서버) 없이 **사용자의 브라우저가 모든 연산과 파일 I/O의 주체**가 되는 완전 무상태(Stateless) 클라이언트 중심 아키텍처입니다.

```mermaid
flowchart TD
    subgraph AWS ["☁️ AWS Cloud (Static Hosting)"]
        R53["Route 53 (DNS)"]
        CF["Amazon CloudFront (CDN + HTTPS/ACM)"]
        S3["Amazon S3 (Private Bucket)"]
        R53 --> CF --> S3
    end

    subgraph Client ["💻 User Browser (Secure Context: HTTPS)"]
        UI["React + TypeScript + SCSS UI"]
        State["Zustand Store"]
        Vault["ApiKeyVault (sessionStorage / AES-GCM)"]
        WikiRAG["Local Wiki RAG Engine"]
        ColorEngine["Color & WCAG 2.1 Engine"]
        Preview["Live Preview & Code Exporter"]
        AIAdapter["Model-Agnostic BYOK Adapter"]
        FSWriter["File System Writer + JSZip Fallback"]

        UI <--> State
        State <--> Vault
        State --> WikiRAG
        State --> ColorEngine
        State --> Preview
        WikiRAG --> AIAdapter
        AIAdapter --> ColorEngine
        AIAdapter --> FSWriter
    end

    subgraph ExternalAI ["🤖 External LLM Providers (Direct CORS Call)"]
        Claude["Anthropic Claude API"]
        OpenAI["OpenAI API"]
        Gemini["Google Gemini API"]
    end

    subgraph LocalOS ["📂 User Local PC"]
        WikiDir["target-dir/wiki/*.md (디자인 지식베이스)"]
        SrcDir["target-dir/src/* (생성된 프로토타입 코드)"]
    end

    CF -- "1. 정적 앱 로드 (HTTPS)" --> UI
    WikiDir -- "2. 로컬 마크다운 읽기" --> WikiRAG
    AIAdapter -- "3. 사용자 API Key 직접 호출" --> Claude & OpenAI & Gemini
    ExternalAI -- "4. Structured JSON 응답" --> AIAdapter
    FSWriter -- "5. 폴더/소스파일 자동 생성" --> SrcDir
```

---

## 2. 모델 중립적 로컬 `wiki/` RAG 엔진 (Zero-Server Knowledge Base)

별도의 벡터 DB나 Python RAG 서버 없이, 브라우저가 사용자의 로컬 `wiki/` 디렉토리 내 마크다운(`.md`) 파일을 직접 스캔하고 토큰 예산 내에서 프롬프트 컨텍스트로 조립하여 **어떤 AI 모델(Claude / OpenAI / Gemini)을 선택하든 동일한 기준**으로 참조하게 합니다.

### 2.1 초기 `wiki/` 자동 시딩 (Seeding)
사용자가 로컬 작업 폴더를 최초 연결했을 때 `wiki/` 디렉토리가 없으면, PaletteKit이 현업 디자인 원칙이 담긴 기본 지식베이스 4종을 자동 생성합니다.
1. `wiki/01-color-rules.md` — 60-30-10 황금 배색 비율 및 채도 제어 규칙
2. `wiki/02-ui-dashboard.md` — SaaS 대시보드 다크/라이트 모드 및 시맨틱 상태 컬러 규칙
3. `wiki/03-landing-conversion.md` — 랜딩페이지 히어로 섹션 및 전환율(CTA) 명도 대비 규칙
4. `wiki/04-poster-typography.md` — 그래픽 포스터 고대비 배색 및 타이포그래피 계층 규칙

### 2.2 컨텍스트 조립 구현 명세 (`wikiRagEngine.ts`)
- **카테고리 우선 정렬:** 현재 선택된 디자인 카테고리 키워드와 파일명/본문 연관도가 높은 문서를 최상단으로 우선 배치합니다.
- **토큰 예산 가드:** 최대 `24,000자` 한도 내에서 문서를 슬라이싱하여 `<design_wiki>` XML 태그 블록으로 감싸 모든 AI 어댑터에 공통 주입합니다.

---

## 3. 하이브리드 컬러 추천 & WCAG 2.1 접근성 엔진

1. **모드 A — 오프라인 색채학 수학 생성 (`0ms`):** 기준 HEX 색상을 HSL로 변환하여 보색(`+180°`), 유사색(`±30°`), 3원색(`+120°, +240°`) 공식으로 60-30-10 팔레트 즉시 산출.
2. **모드 B — AI + 로컬 Wiki 추천 모드 (BYOK):** 사용자의 `wiki/*.md` 규칙과 분위기 키워드를 결합해 AI로부터 팔레트와 선정 근거(`rationale`)를 JSON으로 수신.
3. **후처리 가드레일 — WCAG 2.1 자동 보정 (`enforceContrast`):** 수학으로 생성했든 AI가 추천했든 최종 반환 직전 `background` 및 `primary`의 상대 휘도(Relative Luminance)를 계산하여, 명도 대비가 `4.5:1` 미만일 경우 `textPrimary`를 `#FFFFFF` 또는 `#0F172A`로 강제 교정합니다.

---

## 4. 4종 디자인 카테고리 프리뷰 & 실시간 코드 변환기

### 4.1 디자인 카테고리별 와이어프레임 규격
- **Landing Page (`landing`):** 상단 네비게이션, 히어로 배너, 3단 피처 카드, 고대비 CTA 버튼
- **SaaS Dashboard (`dashboard`):** 좌측 사이드바, 상단 KPI 요약 카드, 데이터 차트/테이블 영역
- **Graphic Poster (`poster`):** `A4/A3 비율(1 : 1.414)` 단일 캔버스, 대형 타이포그래피, `@media print` 인쇄 최적화
- **Mobile App (`mobile`):** `375x812` 뷰포트 프레임, 상태바, 카드 리스트, 하단 탭바

### 4.2 실시간 코드 변환기 (`Code Exporter`)
프리뷰 우측 패널에서 클릭 한 번으로 아래 3가지 포맷을 즉시 복사할 수 있습니다.
- **CSS Variables:** `:root { --pk-primary: ...; }`
- **SCSS Tokens & Mixin:** `$pk-primary: ...;` 및 `@mixin apply-palette`
- **Tailwind CSS:** `tailwind.config.js`의 `theme.extend.colors` 객체

---

## 5. BYOK API Key 수명 주기 및 보안 (`ApiKeyVault`)

- **새로고침(`F5`) 방어 (`sessionStorage` 기본값):** 작업 중 실수로 새로고침해도 API 키가 유지되며, 브라우저 탭이나 창을 닫으면 자동 파기됩니다.
- **선택적 영구 저장 (`AES-GCM` 암호화):** "내 기기에 기억하기" 체크 시 브라우저 내장 Web Crypto API(`AES-GCM`)로 암호화하여 `localStorage`에 보관하며, 상단 헤더의 `[키 즉시 삭제]` 버튼으로 언제든 파기할 수 있습니다.
- **CORS 직접 호출 규격:**
  - OpenAI / Gemini: 표준 `fetch` 직접 호출
  - Anthropic Claude: `'anthropic-dangerous-direct-browser-access': 'true'` 헤더 포함

---

## 6. 로컬 프로젝트 자동 생성 엔진 & 실전 예외 방어

### 6.1 로컬 파일 생성 (`File System Access API` + `JSZip` 폴백)
- Chromium 브라우저: `window.showDirectoryPicker({ mode: 'readwrite' })`로 선택한 로컬 경로에 재귀적으로 디렉토리와 소스 파일을 직접 생성합니다.
- 미지원 브라우저(Safari/Firefox): `JSZip`으로 압축한 프로젝트 ZIP 파일과 자동 실행 스크립트(`setup.sh` / `setup.bat`)를 다운로드합니다.

### 6.2 5대 실전 예외 방어 매트릭스
1. **AI JSON 출력 잘림 방지:** `package.json`, `tsconfig.json`, `vite.config.ts` 등 설정 보일러플레이트는 앱 내 정적 템플릿으로 분리하고, AI에게는 핵심 UI 컴포넌트와 스타일 파일(3~5개)만 생성하게 제한합니다.
2. **시스템 루트 폴더 접근 차단(`SecurityError`):** 바탕화면/다운로드 루트 선택 시 브라우저 보안 에러가 발생하므로 새 하위 폴더 생성을 안내하고, 비어있지 않은 폴더 선택 시 덮어쓰기 경고 모달을 표시합니다.
3. **외부 패키지 환각 방지:** 프롬프트에 외부 UI 라이브러리 임포트를 금지하고 인라인 `<svg>` 및 표준 문법만 사용하도록 강제합니다.
4. **포스터 인쇄 분기:** 포스터 카테고리 선택 시 웹 네비게이션 대신 인쇄용 비율과 `@media print` 규칙을 적용합니다.
5. **인앱 브라우저 감지:** 카카오톡/슬랙 등 인앱 브라우저 접속 시 Chrome/Edge 외부 브라우저 열기 안내 배너를 표시합니다.

---

## 7. AWS 최적 배포 전략 (비용 $0 수렴 구조)

- **구성:** `Route 53` → `CloudFront (OAC + ACM 무료 SSL)` → `S3 (Private Bucket)`
- **HTTPS 필수 사유:** 브라우저의 `showDirectoryPicker()` 및 `Web Crypto API`는 보안 컨텍스트(HTTPS)에서만 동작합니다.
- **CSP 보안 헤더:** CloudFront 응답 헤더 정책의 `connect-src`에 `https://api.anthropic.com`, `https://api.openai.com`, `https://generativelanguage.googleapis.com`만 명시적으로 허용합니다.
- **CI/CD:** GitHub Actions를 통해 `main` 브랜치 푸시 시 `vite build` → `aws s3 sync` → `aws cloudfront create-invalidation` 자동 실행.
