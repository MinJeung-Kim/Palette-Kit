# 기술 스택

기본 스택은 `../../.claude/rules/frontend.md`를 따른다. 여기에는 이 프로젝트의 선택과 이유를 적는다.

| 영역 | 기술 | 선택 이유 | 검토한 대안 |
| --- | --- | --- | --- |
| 아키텍처 | Zero-Backend (브라우저 단독) | 운영비 0, 서버 장애·DB 관리 없음, 사용자 키·문서가 제3 서버를 거치지 않음 | API 프록시 서버 (키 은닉 가능하나 비용·장애 지점·데이터 경유) |
| 언어 | TypeScript 6.0 | 도메인 타입(팔레트, 생성 스펙)과 AI 응답 검증을 타입으로 표현. 7.0이 아닌 6.0을 쓰는 이유는 typescript-eslint가 6.1 미만만 지원하기 때문이다 | JavaScript, TypeScript 7.0 (ESLint 비호환) |
| UI | React 19 | 편집기형 작업 공간 UI. React Compiler를 추가 런타임 없이 쓸 수 있다 | React 18 (Compiler에 `react-compiler-runtime`·`target` 설정 필요), Vue, Svelte |
| 빌드 | Vite | 빠른 개발 서버, 정적 번들 산출(S3 배포에 적합) | — |
| 패키지 매니저 | pnpm | 하네스 기본값 유지 | npm (설계 CI 예시) |
| 렌더링 최적화 | React Compiler | 하네스 기본값. 수동 메모이제이션 제거. `@vitejs/plugin-react` 6에는 Babel 옵션이 없어 `@rolldown/plugin-babel` + `reactCompilerPreset`으로 켠다 (React 공식 설치 문서) | 수동 `useMemo`/`memo` |
| 전역 상태 | Zustand | 팔레트·카테고리·연결 상태 등 Studio 전역 상태를 가볍게 관리 | Context만 사용 (변경 빈도가 높아 리렌더 범위가 넓어짐) |
| 런타임 검증 | zod | AI 응답 JSON·색상 값·생성 파일 목록 검증 | 수동 타입 가드 |
| HTTP | `fetch` (SSE 스트리밍) | AI 응답 스트리밍 수신, 백그라운드 탭 스로틀링 대응 | axios (브라우저 스트리밍 지원이 약함) |
| 프로젝트 내려받기 | JSZip | 서버 없이 브라우저에서 ZIP을 만들어 내려받기. 앱은 사용자 파일을 읽거나 쓰지 않는다 (#35) | File System Access API로 폴더에 직접 쓰기 (사용자 파일을 바꿀 수 있어 쓰지 않음) |
| 파일 폴백 | JSZip | Safari·Firefox에서 프로젝트를 ZIP으로 제공 | 개별 파일 다운로드 |
| 암호화 | Web Crypto API (AES-GCM, 추출 불가 키를 IndexedDB에 보관) | "내 기기 기억" 시 브라우저 내장 암호화, 추가 라이브러리 불필요. 키 원문을 스크립트로 꺼낼 수 없다 | 평문 저장, 외부 암호화 라이브러리, 사용자 비밀번호로 키 생성(매번 입력 필요) |
| AI | Anthropic Claude, OpenAI, Google Gemini (BYOK) | 사용자가 보유한 키·선호 모델 선택. 공통 어댑터로 모델 중립 | 단일 공급사 고정 |
| RAG | 앱 내장 wiki 문서 8종의 카테고리·키워드 연관도 + 문자 수 예산 | 서버·임베딩 없이 동작, 문서는 앱과 함께 배포 | 벡터 DB·임베딩 (서버 필요, 개인 규모에 과함) |
| 디자인 레퍼런스 | 기본 wiki 문서(컬러 키트 3종 + 레퍼런스 사이트 1종) + 추천 응답의 링크·검색 키워드 | 추가 비용 없이 3개 공급사에서 똑같이 동작. 사용자가 문서를 고쳐 팀 레퍼런스로 바꿀 수 있음 | AI 웹 검색 도구(검색 비용, 공급사별 지원 차이, 로그인 필요 사이트는 결과 빈약), 사이트 크롤링(서버 필요·CORS·이용 약관) |
| 스타일 | CSS Module + SCSS, clsx | 하네스 기본값. 앱 UI 토큰은 SCSS, 프리뷰는 CSS 변수 | Tailwind (앱 스타일로는 사용 안 함. 출력 포맷으로만 지원) |
| 구문 강조 | Shiki (`night-owl` 테마, JavaScript 정규식 엔진, html·css·scss·javascript·markdown 문법만) | VS Code와 같은 TextMate 문법·테마. 토큰 배열(`codeToTokens`)을 받아 React 텍스트 노드로 그리므로 `innerHTML`이 필요 없다. JavaScript 엔진은 WASM·`eval`을 쓰지 않아 CSP를 바꾸지 않는다. 처음 화면에 필요 없어 별도 청크로 늦게 불러온다 | 자체 토크나이저(문법 정확도·유지 비용), Prism(전역 객체, SCSS 등 언어 추가가 번거로움), 코드 편집기 라이브러리(읽기 전용 뷰어에 과함) |
| 실행형 프리뷰 | `sandbox="allow-scripts"` iframe(opaque origin) + 실행용 페이지(`runner.html`, classic 스크립트) + `srcdoc`·`data:` URL (#39) | 새 의존성·서버 없이 실행 코드를 앱 출처(API 키)에서 떼어 놓는다. 실행용 스크립트는 Vite 두 번째 빌드 입력으로 classic(IIFE) 형식으로 만든다 (opaque origin의 module 스크립트는 CORS로 막힌다) | 같은 출처 `srcdoc`(앱 CSP 완화 필요), 별도 실행 도메인(인프라 추가), WebContainers(라이선스·COOP/COEP·외부 CDN), 브라우저 빌드 도구 esbuild-wasm·sass(빌드는 별도 이슈) |
| 폰트 | Noto Sans Korean, IBM Plex Mono (앱 번들에 포함) | 하네스 기본값. HEX·대비율 표시는 고정폭. 같은 출처에서 제공해 외부 요청·CSP 예외가 없다 | 외부 폰트 CDN (CSP 도메인 추가, 외부 요청 발생) |
| 테스트 | Vitest, React Testing Library, Playwright, Storybook | 하네스 기본값. 엔진은 단위 테스트, 화면 흐름은 E2E | — |
| 인프라 | S3 + CloudFront + ACM + Route 53 | HTTPS(Secure Context) 필수, 저비용 전역 배포, OAC로 버킷 비공개 | 일반 웹 호스팅 (CSP·OAC 제어 어려움) |
| CI/CD | GitHub Actions + AWS OIDC | `main` 푸시 시 빌드·S3 동기화·무효화 자동화. OIDC로 장기 AWS 키 없이 배포 | 액세스 키를 Secrets에 저장 (원본 설계안, 장기 키 유출 위험), 수동 배포 |
| 백엔드·DB | 없음 | 위 "아키텍처" 참고 | — |

## 규칙과 다른 선택
하네스 기본 규칙(`../../.claude/rules/`)과 다르게 가는 항목이다. 결정 기록은 `../../.claude/wiki/decisions/`에 있다.
- 백엔드 영역 전체 제외: `rules/backend.md` 삭제 (ADR 0001)
- API 키 브라우저 저장 허용: `sessionStorage` 기본, 선택 시 AES-GCM 암호화 후 `localStorage` (ADR 0002)
- 디렉토리: Feature-based 대신 설계의 계층 구조(`types`/`store`/`core`/`adapters`/`components`) + `hooks`·`lib` (ADR 0003)
- 제외 라이브러리: TanStack Query, axios, socket.io-client, xyflow (ADR 0003)
- 추가: JSZip, Web Crypto API (ADR 0003). File System Access API는 로컬 폴더 연결을 없애면서 뺐다 (#35)
- 추가: Shiki — 읽기 전용 코드 뷰어의 구문 강조 (이슈 #12)
- 스타일 예외: `PreviewCanvas` 루트의 `--pk-*` CSS 변수 인라인 주입 허용 (ADR 0003)
- React 19 확정 (하네스 rules는 버전 `미정`이었다)
- 배포 인증: 원본 설계의 액세스 키 대신 GitHub OIDC
- 디자인 레퍼런스: AI 웹 검색 대신 wiki 지식 + 링크

## 미정·확인 필요
- 없음

공급사별 기본 모델 ID는 구현 시 공식 문서로 정한다 (`api.md`의 "구현 시 정할 항목").
