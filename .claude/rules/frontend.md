# 프론트엔드 규칙

적용 대상: 웹 앱 `apps/web/` (모노레포 전환(S1) 전에는 저장소 루트). API 서버는 `backend.md`, AI 서버는 `ai-server.md`를 따른다. 아래 스택에 없는 라이브러리는 확인 없이 추가하지 않는다.

전환 중 (#50, ADR 0011): 브라우저 AI 어댑터(`src/adapters/`)와 키 저장소(`core/apiKeyVault.ts`)는 서버 경유 AI(S4)가 들어올 때 지운다. 그때까지는 이 문서의 해당 문장("S4에서 제거")을 따르고, 새 AI 기능은 서버(`/api/agent/*`) 기준으로 만든다.

## Tech Stack
- 언어: TypeScript
- 라이브러리: React 19
- 패키지 매니저: pnpm
- 빌드 도구: Vite (Rolldown 기본 탑재)
- 렌더링 최적화: React Compiler (`babel-plugin-react-compiler`)
- 전역 상태: Zustand (팔레트, 카테고리, 로그인 여부·이메일, AI 연결 요약, AI 채팅)
- props-drilling 방지: Context API
- HTTP: 브라우저 `fetch` (SSE 스트리밍 수신). `src/lib/`의 API 클라이언트로만 호출한다. 액세스 토큰을 `Authorization` 헤더로 붙이고, 401이면 리프레시 후 한 번 재시도한다.
- 스키마 공유: `packages/contracts`의 zod 스키마로 API 요청·응답을 검증한다.
- 스키마 검증: zod (AI 응답 JSON, 팔레트 값, 생성 파일 목록 런타임 검증)
- 압축 다운로드: JSZip (프로젝트 생성 결과를 ZIP으로 내려받기)
- 구문 강조: Shiki (`night-owl` 테마, JavaScript 정규식 엔진). `src/lib/syntaxHighlighter.ts`에서만 import하고, 토큰 배열을 React 텍스트 노드로 그린다 (`codeToHtml` 미사용)
- 브라우저 API: Web Crypto API (비밀번호 전송 암호화 `lib/transportCrypto.ts`, 전환 중 `apiKeyVault`의 AES-GCM), IndexedDB (전환 중 `apiKeyVault`의 추출 불가 암호화 키에만), BroadcastChannel (프리뷰 새 탭 동기화), Fullscreen API
- 스타일: CSS Module, SCSS
- className 조합: clsx
- 폰트: Noto Sans Korean, IBM Plex Mono. 폰트 파일을 앱 번들에 넣어 같은 출처에서 제공한다. 외부 폰트 CDN(Google Fonts 등)을 쓰지 않는다.
- 단위 테스트: Vitest
- 컴포넌트·훅 테스트: React Testing Library
- E2E·성능 테스트: Playwright
- 컴포넌트 문서화: Storybook
- Tailwind CSS는 앱 스타일링에 쓰지 않는다. Code Exporter가 내보내는 출력 포맷 중 하나일 뿐이다. 출력은 Tailwind v4 방식(`@theme`의 `--color-brand-*`)만 만든다. v3용 `tailwind.config.js`는 출력하지 않는다.

## Commands
모노레포 전환(S1) 후에는 저장소 루트에서 `pnpm --filter web <명령>`으로 실행한다. 전환 전에는 `pnpm <명령>`.
- 개발 서버: `pnpm --filter web dev` (`/api`는 API 서버로 프록시)
- 빌드: `pnpm --filter web build`
- 단위·컴포넌트 테스트: `pnpm --filter web test`
- E2E 테스트: `pnpm --filter web test:e2e`
- 린트: `pnpm --filter web lint`
- 타입 검사: `pnpm --filter web typecheck`
- Storybook: `pnpm --filter web storybook`

## 네이밍
- 컴포넌트·타입: `PascalCase` (예: `PreviewCanvas.tsx`, `ColorPalette`)
- 변수·함수·훅: `camelCase` (예: `useStudioStore`, `buildWikiContext`)
- 엔진·어댑터 모듈 파일: `camelCase.ts` (설계 문서 기준. 예: `colorEngine.ts`, `claudeAdapter.ts`)
- 상수: `UPPER_SNAKE_CASE` (예: `WIKI_CONTEXT_MAX_CHARS`, `WCAG_MIN_CONTRAST`)
- 폴더: 컴포넌트 폴더는 `PascalCase`(예: `components/preview/PreviewStage/`), 그 외 폴더(컴포넌트 묶음 폴더 포함)는 `kebab-case`
- 묶음 폴더 이름은 안에 든 컴포넌트 폴더 이름과 대소문자만 다르게 짓지 않는다 (예: `sidebar/Sidebar/` 금지). Windows·macOS 파일 시스템은 대소문자를 구분하지 않아 같은 폴더가 된다.
- 스타일 파일: `Component.module.scss`, 전역 partial은 `_name.scss`

## 디렉토리 (설계 문서의 계층 구조)
- `src/types/` — 전역 도메인 타입 (`palettekit.ts`: `ColorPalette`, `DesignCategory`, `AIProvider` 등), 스타일 타입 (`style.ts`: `CssVariableStyle`)
- `src/store/` — Zustand 스토어 (`useStudioStore.ts`)
- `src/core/` — UI와 무관한 순수 엔진. React를 import하지 않는다.
  - `colorEngine.ts` 색채학 조화 + WCAG 보정, `codeExporter.ts` CSS/SCSS/Tailwind 변환, `wikiRagEngine.ts` 앱 내장 wiki 컨텍스트 조립(`wikiSeeds.ts` 문서 8종), `templates.ts` 정적 보일러플레이트, `apiKeyVault.ts` 키 저장소
- `src/adapters/` — (S4에서 제거) 브라우저 AI 공급사 어댑터. 새 코드를 더하지 않는다
- `src/components/` — UI 컴포넌트. 공용 UI와 화면 영역별 묶음 폴더로 나눈다. 화면 배치는 `docs/architecture/system.md`의 "화면 배치"를 따른다
  - `shared/` — 화면 영역을 모르는 공용 UI (`Button`, `IconButton`, `Icon`, `TextInput`, `Select`, `SegmentedControl`, `Splitter`, `TreeFolder`, `FileIcon`). 화면 영역 폴더·`store`·`hooks`·`adapters`·`core`·도메인 타입(`types/palettekit`)을 import하지 않고 필요한 값은 props로 받는다. 스토리도 도메인 데이터 대신 예시 값을 쓴다
  - `layout/` 앱 골격(`Workspace`), `header/` 앱 헤더·생성 창, `account/` 로그인·가입 창·계정 메뉴·비밀번호 변경·탈퇴, `connections/` AI 연결 관리 창, `palette/` 팔레트 바, `side-panel/` 레일·사이드바·파일 트리·AI 채팅, `editor/` 코드 편집기, `preview/` 브라우저형 프리뷰
  - 두 영역 이상에서 쓰는 UI는 `shared/`로 옮기고, 한 영역에서만 쓰면 그 영역 폴더에 둔다
  - 묶음 폴더에 `index.ts`(배럴)를 두지 않는다. 컴포넌트 파일을 직접 import한다
  - 새 묶음 폴더가 필요하면 먼저 확인을 요청한다
- `src/runner/` — 실행용 페이지 스크립트 (opaque origin, classic 스크립트로 따로 빌드, ADR 0010). 자기 완결 모듈인 `core/runDocument`·`core/runProtocol`만 import한다
- `src/hooks/` — 컴포넌트에서 엔진·스토어·어댑터를 연결하는 훅
- `src/lib/` — 외부 라이브러리·브라우저 API 래퍼 (API 클라이언트(fetch·SSE·토큰 재발급), 전송 암호화(Web Crypto), JSZip, zod 스키마 헬퍼 등)
- `src/styles/` — 전역 SCSS (`_variables.scss` Studio UI 토큰, `_mixins.scss`, `global.scss`)
- `e2e/` — Playwright 테스트
- 의존 방향: `components` → `hooks` → `store`·`core`·(S4까지 `adapters`) → `lib`·`types`. 역방향 import를 하지 않는다.
- import 경로: 폴더 밖은 `@/` 별칭(`src/`)으로, 같은 폴더 안은 `./`로 쓴다. `../`는 쓰지 않는다 (TS·SCSS 모두. 예: `@use '@/styles/variables' as *;`). 별칭은 `tsconfig.app.json`의 `paths`와 `vite.config.ts`의 `resolve.alias`가 함께 정의한다. 스토리의 Storybook 설정은 `#.storybook/preview`(package.json `imports`)로 가져온다.
- 위 두 경계(`../` 금지, `shared/`의 의존 제한)는 `eslint.config.js`의 `no-restricted-imports`로 강제한다.
- `core`와 `adapters`는 서로 직접 의존하지 않는다. 둘을 엮는 흐름(예: Wiki 컨텍스트 조립 → AI 호출 → 파일 쓰기)은 훅에서 조합한다.
- 디렉토리를 새로 만들거나 이 구조와 다르게 두어야 하면 먼저 확인을 요청한다.

## 컴포넌트
- 함수형 컴포넌트만 사용한다.
- 한 파일에 컴포넌트 하나를 원칙으로 한다.
- props 타입은 명시적으로 정의한다 (`interface XxxProps`).
- 컴포넌트가 200줄을 넘으면 분리를 검토한다.
- 비즈니스 로직(색 계산, 코드 변환, 파일 입출력, 서버 호출)은 `core`·`lib`·훅으로 분리하고 컴포넌트는 렌더링에 집중한다.
- 공용 컴포넌트에는 Storybook 스토리(`*.stories.tsx`)를 함께 작성한다.

## 렌더링 최적화 (React Compiler)
- React Compiler가 메모이제이션을 처리하므로 `useMemo`, `useCallback`, `React.memo`를 기본적으로 쓰지 않는다.
- 측정으로 필요성이 확인된 경우에만 사용하고 사유를 주석으로 남긴다.
- Rules of React를 지킨다: 렌더 중 부수효과 금지, props·state 직접 변경 금지, 훅은 최상위에서만 호출.
- 프리뷰 색상 변경은 실행 중인 문서의 스타일(`tokens.css`의 `--pk-*`)만 바꿔 반영한다. 문서를 다시 실행하지 않는다.

## 상태 관리
- 지역 상태(`useState`)를 우선한다.
- props-drilling이 3단계 이상이면 Context API를 사용한다.
- Zustand는 Studio 전역 상태(팔레트, 카테고리, 로그인 여부·이메일, AI 연결 요약, AI 채팅·생성 진행 상태)에 사용한다.
- 액세스 토큰·AI 키 원문은 Zustand에 넣지 않는다. 액세스 토큰은 API 클라이언트 메모리에만, AI 키는 서버에만 있다 (전환 중 `apiKeyVault` 예외).
- 파생 가능한 값(예: WCAG 보정 텍스트색, 코드 출력 문자열)은 상태로 저장하지 않고 팔레트에서 계산한다.
- 브라우저 저장소에는 화면 설정(패널 크기 등)만 저장할 수 있다. 개인정보·토큰·대화·프롬프트는 저장하지 않는다 (`privacy.md`).

## AI 호출·데이터
- AI 기능은 서버 `/api/agent/*`로만 호출한다. 브라우저에서 AI 공급사 엔드포인트를 부르지 않는다 (S4 전까지는 기존 `src/adapters/` 경로만 유지).
- 최대 문자 수 같은 값은 상수로 분리한다.
- 에이전트 응답은 SSE(`progress`·`result`·`error`)로 받고 진행 역할·글자 수를 표시한다.
- 서버 응답도 신뢰하지 않는 입력으로 보고 `packages/contracts`의 zod 스키마로 검증한 뒤 쓴다. 검증 실패를 사용자 안내로 처리한다.
- 로딩·에러(로그인 필요·공급사 키 오류·429·네트워크·파싱 실패)·빈 상태(로그인 안 함·연결 없음)를 모두 처리한다. 로그인 없이도 색채학 모드·프리뷰·작업 공간은 동작해야 한다.
- 설정 파일(`package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`)은 `templates.ts`의 정적 템플릿으로 만들고, AI에는 App·`_theme.scss`·핵심 컴포넌트 2~3개만 요청한다 (출력 잘림 방지).
- AI 기능은 로그인하고 AI 연결이 있어야 활성화한다. 프로젝트 생성은 로그인 없이도 할 수 있고, 이때는 AI를 호출하지 않고 정적 템플릿과 색 토큰 파일만 만든다.
- 인앱 브라우저 감지는 안내 배너 표시에만 쓴다. 기능 지원 여부는 User-Agent가 아니라 기능 감지로 판단한다.

## 프리뷰
- 프리뷰는 작업 공간 파일을 실행용 샌드박스에서 실행한 결과를 보여 준다 (ADR 0010, `security.md` "실행형 프리뷰"). 실행 문서는 실행용 페이지 안에서 `core/runDocument.ts`가 만든다. 앱은 작업 공간 파일만 넘긴다.
- 브라우저형 기능: 주소 표시, 뒤로·앞으로(실행한 페이지 기록), 새로고침(처음부터 다시 실행), 화면 폭(모바일 375 / 태블릿 768 / 데스크톱), 늘 자동 갱신, 콘솔(도구 막대 아이콘으로 열기), 새 탭, 전체 화면.
- 출력 와이어프레임의 좁은 폭 대응은 iframe 폭에 맞는 미디어 쿼리로 한다 (`preview/wireframe.css`).
- 새 탭 동기화는 `BroadcastChannel`로 한다. 받은 메시지는 신뢰하지 않는 입력이다. 스키마로 검증한 실행 요청만 쓴다 (`security.md`).
- 편집기는 textarea 기반으로 작업 공간 파일을 편집한다. 코드 편집기 라이브러리를 추가하지 않는다. 작업 공간은 메모리 안의 일회용이다 (ADR 0009).

## 사용자 파일
- 앱은 사용자 기기의 파일·폴더를 읽거나 쓰지 않는다. File System Access API(`showDirectoryPicker` 등)를 쓰지 않는다 (#35).
- 프로젝트 생성 결과는 JSZip으로 묶어 내려받게만 한다. ZIP에 넣는 파일 경로 검증 규칙은 `security.md`를 따른다.
- AI 근거 wiki는 앱 내장 문서(`core/wikiSeeds.ts`)만 쓴다. 사용자가 올린 문서를 AI 근거로 쓰지 않는다.

## 스타일
- CSS Module + SCSS를 사용한다. 전역 스타일은 `src/styles/`에만 둔다.
- className 조합은 `clsx`를 사용한다. 문자열 템플릿으로 이어 붙이지 않는다.
- Studio UI의 색상·간격·폰트는 `_variables.scss` 또는 CSS 변수로 관리하고 값을 하드코딩하지 않는다.
- 프리뷰 캔버스의 배색은 `--pk-*` CSS Custom Properties로만 적용한다. Studio UI 토큰과 프리뷰 토큰(`--pk-*`)을 섞지 않는다.
- 인라인 스타일, `!important`는 피한다. 예외: 실행 중에 데이터로 정해지는 값(프리뷰 루트의 `--pk-*` 배색, 스와치 색, 분할 바로 바꾼 패널 크기, 팝업 위치)은 인라인 `style`로 CSS 변수만 넣을 수 있다. 속성 값은 SCSS에서 그 변수를 읽어 적용한다. 이때 `as React.CSSProperties` 단언 대신 `--*` 키를 허용하는 타입(`CssVariableStyle`)을 쓴다.
- 반응형은 모바일 우선으로 작성한다. 포스터 프리뷰는 A4 비율(`aspect-ratio: 1 / 1.414`), 모바일 앱 프리뷰는 375×812 프레임을 유지한다.
- 폰트: 본문은 Noto Sans Korean, 코드·수치(HEX, 대비율)는 IBM Plex Mono.
- 아이콘은 `components/shared/Icon`의 SVG 아이콘만 쓴다. 버튼·안내 글자에 이모지(🚀🔑📋 등)를 아이콘으로 쓰지 않는다. 필요한 아이콘이 없으면 `Icon`에 같은 선 굵기의 24×24 경로로 추가한다 (아이콘 라이브러리는 확인 후에만).

## 접근성
- 시맨틱 태그를 사용하고, 이미지에는 `alt`를 작성한다.
- 클릭 가능한 요소는 `button`/`a`를 사용하고 키보드 접근을 보장한다.
- 리스트 렌더링 시 안정적인 `key`를 사용한다 (index 금지).
- 색상 스와치는 색만으로 정보를 전달하지 않는다. HEX 값·역할 이름을 텍스트로 함께 표시한다.
- Studio UI 자체도 WCAG 2.1 AA(본문 4.5:1) 대비를 지킨다.

## Testing
- 단위 테스트는 Vitest, 컴포넌트·훅은 React Testing Library, E2E·성능은 Playwright를 사용한다.
- 테스트 파일은 대상 옆에 `*.test.ts(x)`로 두고, E2E는 `e2e/`에 둔다.
- RTL은 `getByRole`, `getByLabelText` 등 접근성 기반 쿼리를 우선하고 `data-testid`는 최후 수단으로 쓴다.
- `core/` 엔진(색 조화, 휘도·대비 계산, 코드 변환, 컨텍스트 조립, JSON 추출)은 순수 함수 단위 테스트로 검증한다.
- 서버 호출은 `fetch`를 모킹하고, 모킹 응답도 `packages/contracts` 스키마를 통과하도록 작성한다. 비정상 응답(401 후 리프레시, 429, 잘린 SSE)도 테스트한다.
- ZIP 내려받기는 E2E에서 다운로드한 파일을 풀어 내용을 검증한다.
- UI 변경은 가능하면 브라우저에서 직접 확인하고, 확인하지 못했다면 보고에 명시한다.

## 포맷
- 들여쓰기 공백 2칸, 세미콜론 사용, 작은따옴표.
- 포맷은 Prettier·ESLint 설정을 따른다.
