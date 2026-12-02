# 기술 스택

기본 스택은 `../../.claude/rules/frontend.md`를 따른다. 여기에는 이 프로젝트의 선택과 이유를 적는다.

| 영역 | 기술 | 선택 이유 | 검토한 대안 |
| --- | --- | --- | --- |
| 아키텍처 | Zero-Backend (브라우저 단독) | 운영비 0, 서버 장애·DB 관리 없음, 사용자 키·문서가 제3 서버를 거치지 않음 | API 프록시 서버 (키 은닉 가능하나 비용·장애 지점·데이터 경유) |
| 언어 | TypeScript | 도메인 타입(팔레트, 생성 스펙)과 AI 응답 검증을 타입으로 표현 | JavaScript |
| UI | React (18 이상) | 설계 기준. 컴포넌트 단위 3단 스튜디오 구성 | Vue, Svelte (설계에서 검토 기록 없음) |
| 빌드 | Vite | 빠른 개발 서버, 정적 번들 산출(S3 배포에 적합) | — |
| 패키지 매니저 | pnpm | 하네스 기본값 유지 | npm (설계 CI 예시) |
| 렌더링 최적화 | React Compiler | 하네스 기본값. 수동 메모이제이션 제거 | 수동 `useMemo`/`memo` |
| 전역 상태 | Zustand | 팔레트·카테고리·연결 상태 등 Studio 전역 상태를 가볍게 관리 | Context만 사용 (변경 빈도가 높아 리렌더 범위가 넓어짐) |
| 런타임 검증 | zod | AI 응답 JSON·색상 값·생성 파일 목록 검증 | 수동 타입 가드 |
| HTTP | `fetch` (SSE 스트리밍) | AI 응답 스트리밍 수신, 백그라운드 탭 스로틀링 대응 | axios (브라우저 스트리밍 지원이 약함) |
| 로컬 파일 | File System Access API | 서버 없이 사용자 폴더에 직접 읽기·쓰기 | 다운로드만 제공 (사용성 낮음) |
| 파일 폴백 | JSZip | Safari·Firefox에서 프로젝트를 ZIP으로 제공 | 개별 파일 다운로드 |
| 암호화 | Web Crypto API (AES-GCM) | "키 기억하기" 시 브라우저 내장 암호화, 추가 라이브러리 불필요 | 평문 저장, 외부 암호화 라이브러리 |
| AI | Anthropic Claude, OpenAI, Google Gemini (BYOK) | 사용자가 보유한 키·선호 모델 선택. 공통 어댑터로 모델 중립 | 단일 공급사 고정 |
| RAG | 로컬 `wiki/*.md` 키워드 연관도 + 문자 수 예산 | 서버·임베딩 없이 동작, 사용자가 문서를 직접 편집 | 벡터 DB·임베딩 (서버 필요, 개인 규모에 과함) |
| 스타일 | CSS Module + SCSS, clsx | 하네스 기본값. 앱 UI 토큰은 SCSS, 프리뷰는 CSS 변수 | Tailwind (앱 스타일로는 사용 안 함. 출력 포맷으로만 지원) |
| 폰트 | Noto Sans Korean, IBM Plex Mono | 하네스 기본값. HEX·대비율 표시는 고정폭 | — |
| 테스트 | Vitest, React Testing Library, Playwright, Storybook | 하네스 기본값. 엔진은 단위 테스트, 폴더 쓰기는 Chromium E2E | — |
| 인프라 | S3 + CloudFront + ACM + Route 53 | HTTPS(Secure Context) 필수, 저비용 전역 배포, OAC로 버킷 비공개 | 일반 웹 호스팅 (CSP·OAC 제어 어려움) |
| CI/CD | GitHub Actions | `main` 푸시 시 빌드·S3 동기화·무효화 자동화 | 수동 배포 |
| 백엔드·DB | 없음 | 위 "아키텍처" 참고 | — |

## 규칙과 다른 선택
하네스 기본 규칙(`../../.claude/rules/`)과 다르게 가는 항목이다. 결정 기록은 `../../.claude/wiki/decisions/`에 있다.
- 백엔드 영역 전체 제외: `rules/backend.md` 삭제 (ADR 0001)
- API 키 브라우저 저장 허용: `sessionStorage` 기본, 선택 시 AES-GCM 암호화 후 `localStorage` (ADR 0002)
- 디렉토리: Feature-based 대신 설계의 계층 구조(`types`/`store`/`core`/`adapters`/`components`) + `hooks`·`lib` (ADR 0003)
- 제외 라이브러리: TanStack Query, axios, socket.io-client, xyflow (ADR 0003)
- 추가: JSZip, File System Access API, Web Crypto API (ADR 0003)
- 스타일 예외: `PreviewCanvas` 루트의 `--pk-*` CSS 변수 인라인 주입 허용 (ADR 0003)

## 미정·확인 필요
- 미정: React 메이저 버전 — 18이면 React Compiler에 `react-compiler-runtime`과 `target: '18'` 설정이 추가로 필요하다. 19로 확정할까요?
- 미정: 각 공급사의 기본 모델 ID — 설계 예시는 구 버전이다. 구현 시 공식 문서 기준으로 정한다 (`../../.claude/wiki/integrations.md`).
- 미정: Web Crypto 암호화 키 생성·보관 방식 — 설계에 없다 (`data.md`).
