# 기술 스택

서버 구조 전환(#50, ADR 0011) 이후의 선택과 이유다. 웹 기본 스택은 `../../.claude/rules/frontend.md`를 따르고, 서버 규칙은 설계 승인 후 하네스 동기화에서 `rules/`에 더한다.
새 라이브러리의 버전은 지어내지 않는다. 구현할 때 공식 문서·패키지 저장소에서 최신 안정판을 확인해 고정한다.

## 전체 구조
| 영역 | 기술 | 선택 이유 | 검토한 대안 |
| --- | --- | --- | --- |
| 아키텍처 | 웹(SPA) + NestJS API 서버 + Python AI 서버 + PostgreSQL | 키를 서버에 두어 브라우저 보안 제약(CSP·키 노출) 없이 공급사·모델·에이전트를 늘린다. API 서버가 인증·데이터를, AI 서버가 에이전트를 맡아 책임을 나눈다 | Zero-Backend 유지(ADR 0001, 기능 확장 막힘), NestJS 하나에서 AI까지(LangGraph 등 Python 생태계를 못 씀), Python 하나로 전부(사용자 요청 스택이 아님) |
| 저장소 | 모노레포: pnpm workspace(`apps/web`·`apps/api`·`packages/*`) + uv(`apps/ai`) | 웹·API가 zod 스키마·타입을 공유하고, 한 PR에서 계약 변경을 함께 고친다 | 저장소 분리(계약 불일치·PR 분산), Turborepo·Nx(1인 규모에 과함. 필요해지면 추가) |
| 로컬 개발 | Docker Compose(PostgreSQL만) + 앱은 로컬 실행 | 앱은 핫 리로드로 빠르게, DB만 컨테이너로 같은 버전 | 전부 컨테이너(느린 리로드), 로컬 설치 PostgreSQL(버전 차이) |
| 배포 | `미정` (기능 구현 후) | — | — |
| CI | GitHub Actions: 앱별 lint·typecheck·test·build, E2E | PR마다 자동 검사. Actions는 커밋 해시로 고정 | — |

## 웹 (`apps/web`)
지금 앱을 그대로 옮긴다. 바뀌는 것만 적는다.

| 영역 | 기술 | 선택 이유 | 검토한 대안 |
| --- | --- | --- | --- |
| UI·빌드·상태 | React 19, Vite, Zustand, CSS Module + SCSS, clsx, Shiki, JSZip | 지금과 같다 | — |
| 서버 통신 | `fetch` 래퍼(`src/lib/`) + SSE 수신, 같은 출처 `/api`(개발은 Vite 프록시). 액세스 토큰은 메모리에 두고 `Authorization` 헤더로, 401이면 리프레시 후 한 번 재시도. 비밀번호 본문은 Web Crypto로 전송 암호화(AuthBase `transport-crypto` 웹 쪽) | 리프레시 쿠키(SameSite=Strict)를 같은 출처로 보내 CORS를 열지 않는다 | TanStack Query(서버 캐시 화면이 적어 과함. 화면이 늘면 검토), axios |
| 스키마 | zod (`packages/contracts`를 API와 공유) | 요청·응답 형식을 한곳에서 정의 | OpenAPI 코드 생성(1인 규모에 과함) |
| 키 저장 | 없음 | 키는 서버에만 있다. Web Crypto·IndexedDB 키 저장소(`apiKeyVault`)와 브라우저 AI 어댑터를 지운다 | — |

## API 서버 (`apps/api`)
| 영역 | 기술 | 선택 이유 | 검토한 대안 |
| --- | --- | --- | --- |
| 프레임워크 | NestJS 12 (TypeScript ESM, Express 5 어댑터) | 사용자 지정. 모듈·DI·가드로 인증 경계를 나누기 쉽다. AuthBase와 같은 버전 | — |
| 인증 코어 | AuthBase(본인 템플릿)를 가져와 쓴다: `core/`(설정·에러·래퍼·전송 암호화·요청 제한)와 `features/auth/`(저장소 계약 포함) | 검증된 인증 흐름을 그대로 쓰고, 저장소 구현만 Prisma로 바꾼다 | 처음부터 직접 구현(서버 세션 + CSRF + argon2id, 점검 중 검토안) |
| ORM | Prisma 7 (`prisma-client` 생성기, 드라이버 어댑터 `@prisma/adapter-pg` + `pg`) | 스키마에서 타입 생성, 마이그레이션 도구 포함, NestJS 공식 연동 문서. DB는 API 서버만 다룬다 | TypeORM(데코레이터 엔티티, 타입 추론 약함), Drizzle(SQL에 가깝고 가벼우나 Nest 연동 자료 적음) |
| DB | PostgreSQL | 사용자 지정. 감사 로그·JSON 칼럼 | — |
| 요청 검증 | zod (`packages/contracts`) + 직접 만든 Nest 파이프. AuthBase의 `auth.validators.ts`는 zod로 옮긴다 | 웹과 같은 스키마를 쓴다 | class-validator(Nest 기본, 웹과 스키마 이중화) |
| 비밀번호 | bcrypt (`bcrypt`, cost 12, 고유 솔트, cost를 올리면 다음 로그인 때 재해시) | AuthBase와 같다. 72바이트 상한은 가입 검증으로 막는다 | argon2id(메모리 하드지만 AuthBase와 달라짐) |
| 토큰 | 액세스: JWT HS256 15분(`jsonwebtoken`, 웹 메모리에만). 리프레시: 256비트 난수 7일, httpOnly·Secure·SameSite=Strict·`Path=/api/auth` 쿠키(`cookie-parser`), DB에는 SHA-256 해시만. 쓸 때마다 교체, 재사용이면 그 회원의 모든 리프레시 토큰 폐기 | AuthBase 방식. 리프레시를 폐기하면 최대 15분 안에 끊긴다. 비밀번호 변경·탈퇴 때 모든 리프레시 토큰을 지운다 | 서버 세션 쿠키(점검 중 검토안) |
| 비밀번호 전송 | HTTPS + 본문 2차 암호화: RSA-OAEP(SHA-256, 2048) + AES-256-GCM, 일회용 challenge(120초), `purpose`를 AAD로. 서버는 Node `crypto`, 웹은 Web Crypto | AuthBase 방식. TLS가 끝난 뒤의 로그·덤프에 비밀번호가 평문으로 남지 않게 한다 | HTTPS만 |
| CSRF | 따로 두지 않는다. 액세스 토큰은 `Authorization` 헤더로만 보내고, 리프레시 쿠키는 SameSite=Strict + 인증 경로에만 | 쿠키만으로 동작하는 변경 요청이 없다 | CSRF 토큰 |
| 요청 제한 | `express-rate-limit`(AuthBase `core/rate-limiter.ts` 래퍼): 로그인·가입 IP당 15분 20회 | AuthBase와 같다 | `@nestjs/throttler` |
| 보안 헤더 | `helmet` | AuthBase와 같다 | 직접 헤더 설정 |
| API 문서 | `@nestjs/swagger` (개발 환경만 `/api/docs`) | AuthBase와 같다. 운영에서는 끈다 | 문서 없음 |
| 설정 | Node `--env-file-if-exists=.env` + `core/config.ts` | 의존성 없이 `.env`를 읽는다 (Node 24 내장) | `dotenv`(AuthBase), `@nestjs/config` |
| 키 암호화 | Node `crypto` AES-256-GCM, 키마다 새 IV, 마스터 키는 환경 변수(키 버전 칼럼으로 교체 대비) | 추가 라이브러리 없음. 배포 때 KMS 봉투 암호화로 옮길 수 있게 둔다 | DB 암호화 확장(pgcrypto, 키가 DB와 같은 곳에) |
| 공급사 호출 | `fetch`(Node 내장) — 연결 테스트·모델 목록만. 대화·생성은 AI 서버가 한다 | 가벼운 호출만 API 서버에서 | 공급사 SDK(모델 목록에만 쓰기엔 큼) |
| SSRF 방어 | DNS 조회 결과를 직접 검사하고 그 IP로만 연결 (사설·루프백·링크 로컬·메타데이터 대역 거부, https만, 리다이렉트 안 따름). IP 대역 판별은 `ipaddr.js` | DNS 재바인딩까지 막는다 | 주소 문자열 검사만(우회 쉬움) |
| 로그 | AuthBase `core/logger.ts`(Nest Logger 래퍼): 요청마다 메서드·경로·상태·시간만. 쿼리·헤더·본문은 남기지 않는다 | AuthBase와 같다. 남기지 않는 방식이라 가리기 설정이 필요 없다 | pino + redact |
| 테스트 | Vitest + `unplugin-swc`(데코레이터 메타데이터), supertest, 테스트용 PostgreSQL(Compose). AuthBase의 Jest 테스트는 Vitest로 옮긴다. 저장소 계약 테스트는 인메모리·Prisma 구현 둘 다에 돌린다 | 웹과 같은 테스트 도구 | Jest(AuthBase, 도구 이중화) |

## AI 서버 (`apps/ai`)
| 영역 | 기술 | 선택 이유 | 검토한 대안 |
| --- | --- | --- | --- |
| 언어·패키지 | Python, uv | 사용자 지정. uv는 잠금 파일·가상 환경을 한 도구로 | pip + venv, Poetry |
| 프레임워크 | FastAPI + uvicorn | 비동기 SSE 스트리밍, pydantic 검증 | Flask(비동기·검증 약함) |
| 에이전트 | LangGraph | 사용자 지정. 역할 노드·되돌리기(검수 실패 → 재작업) 분기를 그래프로 표현 | 직접 구현 |
| 모델 호출 | LangChain 채팅 모델 통합(`langchain-anthropic`·`langchain-openai`·`langchain-google-genai`) | LangGraph와 바로 맞물리고, OpenAI 호환 주소는 `base_url`로 처리 | 공급사 SDK 직접(LangGraph 연결 코드가 늘어남) |
| 검증 | pydantic v2 | 에이전트 출력 JSON 검증 | — |
| 데이터 | DB 없음 (상태 없는 서버) | API 서버가 요청마다 키·모델·wiki를 넘긴다. 키를 저장하지 않는다 | AI 서버가 DB 직접 접근(키 노출 면이 늘어남) |
| 내부 인증 | API 서버만 부를 수 있게 공유 비밀 헤더 + 내부망에만 노출 | 외부에서 AI 서버를 직접 못 부르게 | mTLS(배포 정하면 검토) |
| 테스트·검사 | pytest, ruff, mypy, `httpx2`(FastAPI 테스트 클라이언트) | 표준 도구 | — |

## 규칙과 다른 선택
하네스 기본 규칙과 다르게 가는 항목이다. 결정 기록은 `../../.claude/wiki/decisions/`에 있다.
- 백엔드 영역을 다시 둔다: NestJS·Python 서버, DB (ADR 0011이 ADR 0001을 대체)
- 브라우저 API 키 저장을 없앤다 (ADR 0011이 ADR 0002·0007을 대체)
- 웹 디렉토리 구조는 그대로 두고 `apps/web`으로 옮긴다 (ADR 0003 유지). `src/adapters/`(브라우저 AI 어댑터)는 지운다
- 승인된 새 라이브러리: NestJS 12(`@nestjs/common`·`core`·`platform-express`·`swagger`), Express 5, Prisma, `bcrypt`, `jsonwebtoken`, `cookie-parser`, `helmet`, `express-rate-limit`, `ipaddr.js`, `@prisma/adapter-pg`·`pg`(Prisma 7 PostgreSQL 연결, #52), `httpx2`(테스트 전용, #51), `unplugin-swc`, supertest, FastAPI, uvicorn, LangGraph, LangChain 공급사 통합 3종, pydantic, pytest, ruff, mypy (#50)
- 인증은 AuthBase를 따른다: 개발 도구만 PaletteKit에 맞춘다(npm → pnpm, Jest → Vitest, ESLint 8 → 현재 flat config)
- 디자인 레퍼런스: 지금처럼 AI 웹 검색 대신 앱 내장 wiki + 링크
- 앞선 결정 유지: Shiki(#12), 실행형 프리뷰 샌드박스(ADR 0010), JSZip

## 미정·확인 필요
- 미정: 배포 방식 (기능 구현 후)
- Node는 AuthBase와 같은 24 LTS(`.nvmrc`). Python·PostgreSQL은 구현 시 최신 안정판으로 고정하고 `.python-version`·Compose 이미지 태그에 적는다
