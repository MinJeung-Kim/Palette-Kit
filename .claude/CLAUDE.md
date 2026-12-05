# CLAUDE.md

이 파일은 작업 기준 문서의 진입점이다. 세부 규칙은 `.claude/rules/`에 분리되어 있다.
작업 전 아래 문서를 읽는다.

## 먼저 읽을 문서

1. @rules/common.md — 공통 작업 원칙, 소통, 금지사항 (항상)
2. @rules/git.md — 브랜치, 커밋, PR (항상)
3. @rules/security.md — 보안, 인증·AI 키 서버 보관·SSRF, AI 응답·ZIP 방어 (항상)
4. @rules/privacy.md — 개인정보(회원 데이터)·사용자 입력 데이터 보호 (항상)
5. @rules/testing.md — 테스트·검증 (항상)
6. @rules/workflow.md — 작업 절차: 의도 파악 → 이슈 → 설계·프로토타입 점검 → 구현 (항상)
7. @rules/frontend.md — 웹 스택·디렉토리·코드 규칙 (`apps/web` 작업 시)
8. @rules/backend.md — API 서버 규칙 (`apps/api` 작업 시)
9. @rules/ai-server.md — AI 서버 규칙 (`apps/ai` 작업 시)

## 설계 문서 (docs)

- 설계(요구사항, 시스템·인프라·기술 스택·데이터·API 아키텍처)는 프로젝트 루트 `docs/`에 있다.
- 구현은 `docs/README.md`에서 `승인` 상태인 문서를 기준으로 한다. 설계의 기준은 Markdown 문서다.
- `docs/architecture_design.md`, `docs/prototype_design.md`, `docs/references/color-kit.md`는 원본 설계 자료다. 같은 이름의 `.html`은 그 이전 판이다. 우선순위: `docs/README.md` 목록의 문서 → 원본 `.md` → `.html`.
- 원본 설계 자료의 코드 샘플은 의도를 보여주는 예시다. 그대로 복사하지 않고 `rules/`에 맞춰 구현한다 (알려진 문제는 `wiki/pitfalls.md`).
- 각 문서의 "미정·확인 필요" 항목에 걸린 코드는 구현 전에 사용자에게 확정을 요청한다.

## 프로젝트 지식 (wiki)

- 도메인 용어, 외부 연동, 반복 실수, 결정 기록, 작업 절차는 `.claude/wiki/`에 있다.
- 작업 시작 시 `wiki/README.md`의 목차에서 관련 문서만 골라 읽는다. 전부 미리 읽지 않는다.
- 작업 중 알게 된 비자명한 사실(반복 실수, 숨은 비즈니스 규칙, 설계 결정)은 해당 wiki 문서에 반영하거나 반영을 제안한다.
- `.claude/wiki/`(하네스 지식 문서)와 제품 기능의 wiki(앱에 내장된 디자인 규칙 문서, `src/core/wikiSeeds.ts`)는 서로 다른 것이다. 혼동하지 않는다.

## Project Overview

- PaletteKit: UI/UX 디자이너·프론트엔드 개발자용 공개 웹 서비스. 컬러 팔레트를 조합하면 4종 카테고리(`landing`·`dashboard`·`poster`·`mobile`) 와이어프레임 프리뷰와 CSS·SCSS·Tailwind 코드를 즉시 보여 주고(로그인 없이), 회원은 자기 AI 키·공급사·모델을 서버에 등록해 디자인팀 에이전트(아트 디렉터·컬러 디자이너·UI 디자이너/프론트 개발자·접근성 검수)로 근거·레퍼런스가 붙은 팔레트 추천과 프로토타입 스타터 킷(ZIP)을 받는다. 사용자 기기의 파일은 읽거나 쓰지 않는다.
- 구조(#50, ADR 0011): 웹(React SPA) + NestJS API 서버(회원·세션·AI 연결·감사 로그, PostgreSQL) + Python AI 서버(FastAPI·LangGraph, 상태 없음). 브라우저는 AI 공급사를 직접 부르지 않는다. 배포 방식은 기능 구현 후 정한다.

## Tech Stack

- 웹: React 19, TypeScript, Vite, SCSS(CSS Module), Zustand, zod, JSZip — 상세는 `rules/frontend.md`
- API 서버: NestJS 12, Prisma, PostgreSQL, AuthBase 인증 코어(bcrypt·JWT + 교체형 리프레시 쿠키·전송 암호화) — `rules/backend.md`
- AI 서버: Python, uv, FastAPI, LangGraph, LangChain 공급사 통합(Claude·OpenAI·Gemini·OpenAI 호환) — `rules/ai-server.md`, `wiki/integrations.md`
- 배포: 미정 (기능 구현 후). 이전 정적 배포 설계는 `wiki/decisions/0004-github-oidc-deploy.md`

## Common Commands

- 웹: `rules/frontend.md`의 Commands, API 서버: `rules/backend.md`, AI 서버: `rules/ai-server.md`
- 로컬 DB: `docker compose up -d`

## Directory Guide

- 지금은 저장소 루트가 웹 앱이다 (`index.html`, `package.json`, `vite.config.ts`, `src/`). 서버 전환(S1)에서 모노레포로 옮긴다: `apps/web`(지금 앱), `apps/api`(NestJS), `apps/ai`(FastAPI), `packages/contracts`(zod 계약), `packages/wiki`(앱 내장 wiki) — `docs/architecture/system.md` "코드 구조"
- 웹 `src/`: `types/` 도메인 타입 · `store/` Zustand · `core/` 엔진 · `components/` UI(`shared/` 공용 + 화면 영역별 묶음) · `lib/` 라이브러리 래퍼 · `styles/` 전역 스타일. `adapters/`(브라우저 AI 어댑터)는 서버 전환 때 지운다
- 폴더 밖 import는 `@/` 별칭(`src/`)을 쓴다.
- 세부 구조와 의존 방향은 `rules/frontend.md`의 "디렉토리"를 따른다.

## 디렉토리별 규칙

- 특정 폴더에 별도 규칙이 있으면 해당 폴더의 `CLAUDE.md`를 먼저 읽는다.
- 하위 `CLAUDE.md`는 상위 규칙을 반복하지 않고 예외·추가 규칙만 적는다.

## Do Not

- 이슈 없이 작업을 시작하지 않는다.
- 설계 대상 작업(`workflow.md`)은 사용자 승인 전에 구현하지 않는다.
- `main` 브랜치에 직접 커밋하지 않는다.
- `.env*`, 시크릿, 토큰, AI API 키, 개인키(`*.pem`)를 읽거나 커밋하지 않는다.
- 실제 개인정보·실제 API 키를 로그·테스트 데이터·커밋에 남기지 않는다.
- 새 외부 라이브러리를 추가하기 전에 반드시 확인을 요청한다.
- 설계(`docs/`)에 없는 서버·DB·외부 전송 대상·분석 도구를 추가하지 않는다. 필요해 보이면 이유를 들어 먼저 제안한다.
- 요청 범위 밖의 파일을 리팩터링하지 않는다.

## Communication

- 모든 응답은 한국어로 작성한다.
- 코드 주석은 한국어로 작성한다.
- 불확실하면 추측하지 말고 질문한다.
