# 0003. 프론트엔드 디렉토리 구조와 스택 조정

- 상태: 채택

## 배경
하네스 기본 프론트엔드 규칙은 서버 데이터가 있는 업무용 앱을 전제로 한다 (Feature-based 구조, TanStack Query, axios, socket.io-client, xyflow). PaletteKit 설계는 서버 없는 단일 화면 스튜디오이고, 계층형 디렉토리를 정의한다.

## 결정
- 디렉토리: 설계의 계층 구조(`types`, `store`, `core`, `adapters`, `components`, `styles`)를 채택하고, 라이브러리 래퍼용 `lib`와 연결 훅용 `hooks`만 추가한다.
- 제거: TanStack Query(캐시할 서버 데이터 없음), axios(AI SSE 스트리밍에 `fetch`가 적합), socket.io-client(실시간 서버 없음), xyflow(다이어그램 화면 없음).
- 추가: JSZip(프로젝트 ZIP 내려받기), 브라우저 Web Crypto API. File System Access API는 ADR 0008로 뺐다.
- 유지: pnpm(설계 CI 예시의 npm 대신), Vite, React Compiler, Zustand, zod, CSS Module + SCSS, clsx, Vitest·RTL·Playwright·Storybook.
- 스타일 예외: `PreviewCanvas` 루트의 `--pk-*` CSS 변수 인라인 주입은 허용한다.

## 검토한 대안
- Feature-based 유지(`features/palette`, `preview`, `code-export`, `wiki-rag`, `ai`, `scaffold`): 확장성은 좋지만 설계 문서와 경로가 달라지고, 엔진 간 공유가 많아 feature 경계가 흐려진다.
- npm 사용: 설계 CI 예시와 맞지만 하네스의 lock 파일·명령어 규칙을 모두 바꿔야 한다.

## 결과
- `rules/frontend.md`, `CLAUDE.md`, `settings.json`이 이 결정을 따른다.
- 구현 시 `.github/workflows/deploy.yml`은 설계 예시와 달리 pnpm으로 작성한다.
- 출처: `docs/prototype_design.html` §2, §3
