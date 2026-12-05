# 함정·반복 실수

같은 실수를 두 번 하지 않기 위한 기록이다. 강제가 필요한 항목은 `rules/`로 옮기고 여기서 지운다.

<!-- 항목 형식:
## 짧은 제목
- 증상: 무엇이 잘못되었나
- 원인: 왜 그랬나
- 올바른 방법: 앞으로 어떻게 하나
- 관련 위치: 파일 경로
-->

## 흰색/#0F172A 중 고르기만으로는 4.5:1이 보장되지 않는다
- 증상: 중간 명도 배경에서 자동 선택한 글자색도 4.5:1 미만이다. 회색 배경 기준 9단계가 실패하고, `#7B7B7B`에서는 최대 4.23:1이다.
- 원인: 설계의 `getAccessibleTextColor`는 두 후보 중 대비가 큰 쪽을 고를 뿐, 결과가 4.5:1 이상인지 확인하지 않는다. `#0F172A`의 상대 휘도는 약 0.0088이다.
- 올바른 방법: 선택 후 대비를 다시 계산해 4.5:1 미만이면 `#000000`을 쓴다. 흰색과 순수 검정 중 하나는 어떤 배경에서도 최소 4.58:1(√21)이 나오므로 항상 기준을 만족한다. 배경색은 바꾸지 않는다 (확정, `docs/architecture/data.md`).
- 관련 위치: `docs/architecture_design.html` §3.1, `src/core/colorEngine.ts`

## 설계 문서 코드 샘플을 그대로 복사하지 않는다
- 증상: 샘플을 붙여 넣으면 규칙 위반이나 깨진 코드가 생긴다.
- 원인:
  - HTML판에서는 문자열의 `\n`이 실제 줄바꿈으로 바뀌어 `blocks.join(...)`, 템플릿 문자열이 깨져 있다.
  - `buildWikiContext`는 `kind === 'file'`로 좁힐 수 있는데도 `as FileSystemFileHandle` 단언을 쓰고, `24000`·`10`·`5` 같은 매직 넘버가 있다.
  - `PreviewCanvas`의 `previewStyle` 예시는 `as React.CSSProperties` 단언으로 CSS 변수 키를 통과시킨다.
  - 화면 예시의 추천 근거가 `wiki/02-ui-rules.md`를 가리키지만, 실제 내장 문서 파일명은 `02-ui-dashboard.md`다.
- 올바른 방법: 샘플은 동작 의도만 참고하고, `rules/common.md`(타입 단언 금지, 상수 분리)에 맞춰 다시 작성한다. CSS 변수 스타일은 `--pk-*` 키를 허용하는 타입을 따로 정의해 단언 없이 넘긴다.
- 관련 위치: `docs/architecture_design.html` §2.2, §3.1, `docs/prototype_design.md` §1, §4.3

## `.claude/wiki/`와 제품의 wiki를 혼동하지 않는다
- 증상: 하네스 문서를 제품 wiki 데이터로 쓰거나, 제품 wiki 관련 작업에서 `.claude/wiki/`를 고친다.
- 원인: 이름이 같다.
- 올바른 방법: 제품 wiki는 앱에 내장된 문서(`src/core/wikiSeeds.ts`)다. `.claude/wiki/`는 개발용 지식 문서다.

## AI 응답 JSON이 깨지는 경우
- 증상: `JSON.parse` 실패.
- 원인: (1) 일부 모델이 응답 앞뒤에 마크다운 코드 펜스를 붙인다. (2) 파일을 너무 많이 만들다 출력 토큰 한도에 걸려 잘린다.
- 올바른 방법: 첫 `{`부터 마지막 `}`까지 추출한 뒤 파싱하고 zod로 검증한다. 설정 파일은 정적 템플릿으로 만들고 AI에는 App·`_theme.scss`·컴포넌트 2~3개만 요청한다. 잘림이 감지되면 재시도·안내한다.
- 관련 위치: `src/adapters/aiAdapter.ts`, `src/core/templates.ts`

## 백그라운드 탭에서 AI 생성이 멈춘다
- 증상: 15~40초 걸리는 생성 중 다른 탭으로 가면 진행이 멈추거나 끊긴다.
- 원인: 브라우저의 백그라운드 탭 스로틀링.
- 올바른 방법: 스트리밍(`stream: true`)으로 연결을 유지하고 진행률을 표시한다.
- 관련 위치: `src/adapters/`

## Vite 공식 템플릿 기본값이 하네스 규칙과 다르다
- 증상: `pnpm create vite`의 react-ts 템플릿은 TypeScript 7과 oxlint를 쓴다. 그대로 ESLint를 붙이면 typescript-eslint가 TS 7을 지원하지 않아 동작하지 않는다.
- 원인: typescript-eslint는 TypeScript 6.1 미만만 지원한다. 또 `eslint-plugin-react`는 ESLint 9.7까지만 지원하는데 ESLint 9는 지원 종료(deprecated) 상태다.
- 올바른 방법: TypeScript는 6.0.x, ESLint는 10.x를 쓴다. `eslint-plugin-react` 대신 기본 규칙 `no-restricted-syntax`로 `dangerouslySetInnerHTML`·`innerHTML` 대입을 막는다. 버전을 올릴 때는 `npm view <패키지> peerDependencies`로 호환 범위를 먼저 확인한다.
- 관련 위치: `package.json`, `eslint.config.js`

## plugin-react 6에서는 React Compiler를 Babel 옵션으로 켤 수 없다
- 증상: `react({ babel: { plugins: ['babel-plugin-react-compiler'] } })`가 동작하지 않는다.
- 원인: `@vitejs/plugin-react` 6.0부터 내장 Babel 옵션이 없어졌다 (Oxc 기반).
- 올바른 방법: `@rolldown/plugin-babel`의 `babel({ presets: [reactCompilerPreset()] })`를 플러그인에 추가한다. `@babel/core`는 7.x로 고정한다 (컴파일러가 Babel 7 타입을 요구). 적용 여부는 빌드 결과에 `react.memo_cache_sentinel`이 있는지로 확인한다.
- 관련 위치: `vite.config.ts`

## Storybook 11은 설정·스토리 형식이 바뀌었고 기본으로 사용 통계를 보낸다
- 증상: 예전 `StorybookConfig` 객체·`Meta`/`StoryObj` 예시가 맞지 않는다. 빌드 로그에 텔레메트리 안내가 나온다.
- 원인: Storybook 11은 `defineMain`(`@storybook/react-vite/node`), `definePreview`, `preview.meta(...)` 형식(CSF Next)을 쓰고, 익명 사용 통계를 기본으로 보낸다.
- 올바른 방법: `.storybook/main.ts`·`preview.ts`의 현재 형식을 따르고, `core.disableTelemetry: true`를 유지한다 (개인정보 규칙의 외부 전송).
- 관련 위치: `.storybook/`

## Windows에서 Prettier 검사가 거의 모든 파일에서 실패한다
- 증상: `prettier --check`가 수정하지 않은 파일까지 "Code style issues"로 표시한다.
- 원인: `core.autocrlf=true`인 Windows Git이 체크아웃할 때 LF를 CRLF로 바꾸는데, Prettier는 기본으로 LF만 허용한다.
- 올바른 방법: 저장소의 `.gitattributes`(`* text=auto eol=lf`)가 작업 폴더도 LF로 고정한다. 이미 CRLF로 받은 파일은 `prettier --write`로 맞춘다. 저장소에는 LF로 들어 있으므로 내용 변경으로 잡히지 않는다.
- 관련 위치: `.gitattributes`, `.prettierrc.json`

## 묶음 폴더 이름이 컴포넌트 폴더와 대소문자만 다르면 같은 폴더가 된다
- 증상: `components/workspace/`를 만들고 `Workspace/`를 그 안으로 옮기면 `git mv`가 "Invalid argument"로 실패한다. 실제로는 `workspace/`가 기존 `Workspace/`와 같은 폴더로 열린다.
- 원인: Windows(NTFS)와 macOS(기본 APFS)는 경로의 대소문자를 구분하지 않는다. Linux CI에서는 두 폴더가 따로 생겨 환경마다 결과가 달라진다.
- 올바른 방법: 묶음 폴더는 안에 든 컴포넌트와 다른 단어로 짓는다 (`layout/Workspace/`, `side-panel/Sidebar/`). 규칙은 `rules/frontend.md` "네이밍"에 있다.
- 관련 위치: `src/components/`

## Windows에서 폴더 이름 바꾸기가 "Permission denied"로 실패한다
- 증상: `git mv src/components/PreviewStage ...`처럼 폴더째 옮기면 재시도해도 계속 실패한다.
- 원인: 편집기의 TypeScript 서버·파일 감시가 폴더 핸들을 잡고 있으면 Windows는 폴더 이름 바꾸기를 막는다. 파일 하나하나의 이동은 막지 않는다.
- 올바른 방법: 폴더 대신 `git ls-files`로 파일 목록을 얻어 파일 단위로 `git mv` 한다. 남은 빈 폴더는 git이 추적하지 않으므로 지워도 된다.
- 관련 위치: `src/components/`

## 여러 worktree에서 E2E를 동시에 돌리면 서로의 서버에 붙는다
- 증상: E2E가 중간부터 `net::ERR_CONNECTION_REFUSED at http://localhost:4173/`로 실패하거나, 다른 브랜치의 빌드를 대상으로 통과한다.
- 원인: `playwright.config.ts`는 4173 포트를 고정하고, 로컬에서는 `reuseExistingServer`로 이미 떠 있는 서버를 재사용한다. 다른 worktree의 E2E가 같은 포트에 서버를 띄웠다 내리면 그 서버를 쓰다 끊긴다.
- 올바른 방법: 다른 worktree에서 E2E가 돌고 있으면 끝난 뒤 실행하거나, 포트와 `reuseExistingServer: false`만 바꾼 임시 설정(`-c`)으로 격리해 실행한다. 임시 설정 파일은 커밋하지 않는다.
- 관련 위치: `playwright.config.ts`

## opaque origin 실행용 iframe에서 `blob:` 하위 리소스와 module 스크립트가 막힌다
- 증상: `sandbox="allow-scripts"`(`allow-same-origin` 없음) iframe 안에서 만든 `blob:null/...` URL을 `<script src>`·`<link href>`로 쓰면 "Not allowed to load local resource"로 실패한다. 실행용 페이지 스크립트를 `<script type="module">`로 불러오면 "from origin 'null' has been blocked by CORS policy"로 실패한다.
- 원인: opaque origin 문서는 출처가 `null`이라 자기 `blob:` URL을 하위 리소스로 쓸 수 없고, module 스크립트는 CORS 요청이라 `Access-Control-Allow-Origin`이 없으면 막힌다.
- 올바른 방법: 실행 문서는 안쪽 iframe `srcdoc`에 넣고, CSS는 `<style>`, 스크립트는 인라인, ES 모듈 사이 import·이미지는 `data:` URL로 바꾼다. 실행용 페이지 스크립트는 classic(IIFE) 형식으로 빌드한다. `srcdoc`·`data:` 문서는 실행용 페이지의 CSP를 물려받는다 (#39 기술 검증, Chromium).
- 관련 위치: `docs/architecture/infrastructure.md` "실행용 페이지 CSP", ADR 0010

## 앱 출처에서 `DOMParser`로 사용자 HTML을 파싱하면 운영에서만 막힌다
- 증상: 개발 서버·단위 테스트에서는 되는데 운영(CSP `require-trusted-types-for 'script'`, `trusted-types 'none'`)에서는 `DOMParser.parseFromString`이 TypeError로 실패한다.
- 원인: `DOMParser.parseFromString`은 Trusted Types 대상(sink)이다. 앱 CSP는 정책을 만들 수 없게 해 두었다. 개발 서버에는 CSP가 없어 드러나지 않는다.
- 올바른 방법: 사용자 HTML 파싱은 실행용 페이지(opaque origin, 자체 CSP) 안에서만 한다 (`core/runDocument`를 `src/runner/`에서 부름). 미리 보기 서버는 운영 CSP를 붙이므로 E2E로 확인한다 (`vite.config.ts`).
- 관련 위치: `src/runner/runner.ts`, `vite.config.ts`, ADR 0010

## 교체형 리프레시 토큰을 동시에 두 번 쓰면 세션이 모두 끊긴다
- 증상: 새로고침 직후나 여러 요청이 동시에 401을 받은 뒤 로그인이 풀린다. 감사 로그에 `token.reuse`가 남는다.
- 원인: 리프레시 토큰은 쓸 때마다 교체된다. 같은 쿠키로 `/api/auth/refresh`를 두 번 보내면 두 번째가 "이미 교체된 토큰 재사용"으로 잡혀 그 회원의 모든 토큰이 폐기된다. React StrictMode의 effect 두 번 실행도 같은 문제를 낸다.
- 올바른 방법: 웹은 진행 중인 리프레시 약속(promise)을 하나만 두고 함께 기다린다 (`lib/apiClient.ts`의 `refresh`). 서버는 비밀번호 변경·탈퇴 때 토큰을 폐기하지 않고 지운다(`deleteAllForUser`). 폐기로 남기면 다른 기기의 리프레시가 재사용 탐지로 잡혀 방금 발급한 새 토큰까지 폐기된다.
- 관련 위치: `apps/web/src/lib/apiClient.ts`, `apps/api/src/features/auth/auth.service.ts`

## 비밀번호가 틀린 401에 리프레시 후 재시도하면 400이 된다
- 증상: 비밀번호 변경·탈퇴에서 지금 비밀번호를 틀리면 "비밀번호가 맞지 않습니다" 대신 `TRANSPORT_CHALLENGE_INVALID`(400)가 온다.
- 원인: 전송 암호화 봉투의 challenge는 서버가 복호화하며 한 번 쓰면 끝난다. 비밀번호 확인 실패(`INVALID_CREDENTIALS`)는 복호화 뒤에 나므로 같은 봉투를 다시 보내면 challenge가 이미 없다.
- 올바른 방법: 401이라도 에러 코드가 `UNAUTHORIZED`(액세스 토큰 없음·만료, 인증 가드가 복호화보다 먼저 거부)일 때만 리프레시 후 재시도한다.
- 관련 위치: `apps/web/src/lib/apiClient.ts`

## supertest 쿠키 저장소는 다른 경로로 설정된 쿠키를 보내지 않는다
- 증상: `/api/account/password` 응답이 준 새 리프레시 쿠키로 `/api/auth/refresh`를 부르면 401이다.
- 원인: 리프레시 쿠키는 `Path=/api/auth`다. supertest(superagent) 에이전트는 응답 경로와 다른 Path의 쿠키를 저장소에 넣지 않는다. 브라우저는 정상 동작한다.
- 올바른 방법: 테스트에서 `set-cookie` 값을 꺼내 `Cookie` 헤더로 직접 보낸다.
- 관련 위치: `apps/api/tests/features/account/account.api.test.ts`
