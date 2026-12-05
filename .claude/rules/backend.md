# 백엔드 규칙 (API 서버)

적용 대상: `apps/api/` 하위 작업. 인증 코어는 AuthBase(https://github.com/MinJeung-Kim/AuthBase)를 가져와 쓰고, 개발 도구는 저장소 공통(pnpm·Vitest·ESLint flat config)에 맞춘다 (#50, ADR 0011).
아래 스택에 없는 라이브러리는 확인 없이 추가하지 않는다. AI 서버(`apps/ai/`)는 `ai-server.md`를 따른다.

## Tech Stack
| 항목 | 내용 |
| --- | --- |
| 런타임 | Node.js 24 (루트 `.nvmrc`) |
| 언어 | TypeScript strict, ESM(`"type": "module"`, `module: nodenext`) |
| 패키지 매니저 | pnpm (workspace, `--filter api`) |
| 웹 프레임워크 | NestJS 12 (`@nestjs/common`·`core`·`platform-express`, Express 5 어댑터) |
| DB | PostgreSQL + Prisma 7 (`prisma`·`@prisma/client`, 드라이버 어댑터 `@prisma/adapter-pg`·`pg`) |
| 요청 검증 | zod (`packages/contracts`와 공유) + `core/`의 zod 파이프 |
| 비밀번호 해시 | bcrypt (`bcrypt`, 해시마다 고유 솔트) |
| 전송 구간 암호화 | Node 내장 `crypto` (RSA-OAEP SHA-256 + AES-256-GCM) |
| 액세스 토큰 | JWT HS256 (`jsonwebtoken`) |
| 리프레시 토큰 | 불투명 난수 토큰 (Node `crypto`), httpOnly 쿠키 (`cookie-parser`) |
| AI 키 암호화 | Node `crypto` AES-256-GCM (`core/key-cipher.ts`) |
| 나가는 요청 | Node `fetch` + SSRF 방어 래퍼 (`core/outbound.ts`, IP 대역 판별 `ipaddr.js`) |
| 보안 헤더·요청 제한 | `helmet`, `express-rate-limit` |
| 설정 | Node `--env-file-if-exists=.env` + `src/core/config.ts` |
| API 문서 | `@nestjs/swagger` (개발 환경만) |
| 테스트 | Vitest + `unplugin-swc`(데코레이터 메타데이터), supertest, 테스트용 PostgreSQL |

쓰지 않는 것: `@nestjs/config`, `@nestjs/jwt`, `@nestjs/passport`, `@nestjs/throttler`, `class-validator`, `cors`(웹과 같은 출처라 CORS를 열지 않는다). 같은 역할을 `core/`의 래퍼가 한다.
메이저 버전 업그레이드는 확인을 요청한다.

## Commands
| 작업 | 명령 (저장소 루트) |
| --- | --- |
| 개발 서버 | `pnpm --filter api dev` |
| 빌드 | `pnpm --filter api build` |
| 테스트 | `pnpm --filter api test` |
| DB 테스트 (저장소 계약, 테스트용 PostgreSQL) | `pnpm --filter api test:db` (`TEST_DATABASE_URL`, 기본 로컬 `palettekit_test`) |
| 특정 테스트 | `pnpm --filter api test -- tests/features/auth/auth.api.test.ts -t "<테스트 이름>"` |
| 린트 | `pnpm --filter api lint` |
| 타입 검사 | `pnpm --filter api typecheck` (테스트는 트랜스파일만 하므로 따로 실행) |
| Prisma 클라이언트 생성 | `pnpm --filter api exec prisma generate` |
| 마이그레이션 (개발) | `pnpm --filter api exec prisma migrate dev --name <이름>` |
| 로컬 DB | `docker compose up -d` (루트 `docker-compose.yml`) |

- `prisma migrate reset`, `prisma db push --force-reset`, `docker compose down -v`처럼 데이터를 지우는 명령은 실행하지 않는다 (`settings.json`에서 차단).

## ESM·TypeScript 규칙
- 상대 경로 import에 `.js` 확장자를 붙인다 (`import { AppError } from './errors.js'`).
- 타입만 가져올 때는 `import type` 또는 `import { type X }` (`verbatimModuleSyntax`).
- 파일 기준 경로는 `import.meta.url`로 구한다.
- `any`·타입 단언으로 오류를 덮지 않는다 (`common.md`).

## 디렉토리 (Feature-based, AuthBase 구조)
| 위치 | 역할 |
| --- | --- |
| `src/main.ts` | 진입점. 설정 로드, 서버 기동만 |
| `src/app.ts` | 조립 지점. `createApp()`이 Nest 앱을 만들고 라우팅 전 Express 미들웨어(helmet, HTTPS 강제, 본문 파서, 쿠키)를 등록 |
| `src/app.module.ts` | 루트 모듈. `AppModule.register({ config, repositories, logger })` |
| `src/core/` | 설정(`config.ts`), 에러(`errors.ts`), 로거, 라이브러리 래퍼(`password-hasher`·`token`·`rate-limiter`·`key-cipher`·`outbound`·`prisma`), 전송 암호화·challenge, 전역 필터·파이프·가드, 주입 토큰 |
| `src/features/<기능>/` | `auth`(AuthBase), `account`, `connections`, `agent`, `audit`. 파일은 `<기능>.<역할>.ts` |
| `src/features/<기능>/repositories/` | 저장소 계약(`index.ts`) + `prisma-*.repository.ts` + `in-memory-*.repository.ts`. `index.ts`의 `createRepositories()`가 DB 연결 지점 |
| `prisma/` | `schema.prisma`, `migrations/` |
| `tests/` | `src/` 구조를 미러링. `tests/helpers/`에 공용 유틸 |

- `dist/`는 빌드 결과다. 고치거나 커밋하지 않는다.

## 계층 책임
| 계층 | 책임 | 금지 |
| --- | --- | --- |
| `controller` | HTTP 입출력(상태 코드, 쿠키, 헤더)만 | 업무 로직 |
| `service` | 업무 규칙 | Express `req`/`res` 의존, Prisma 직접 호출 |
| `repository` | 데이터 접근 전담 (Prisma는 여기서만) | 저장소 코드를 다른 계층에 두기 |

- 호출 방향: `controller` → `service` → `repository`만 허용한다. 역방향·건너뛰기 금지.
- 요청 처리 순서: 가드(요청 제한, 인증) → 파이프(복호화, 검증) → 컨트롤러. 요청 제한이 복호화보다 먼저 실행돼야 한다.

## 의존성 주입
- 의존성은 Nest DI로 주입한다. 모듈 최상위에서 상태·싱글턴을 만들지 않는다 (테스트 격리).
- 설정·저장소·로거는 `AppModule.register()` 인자로 받는다. `createApp()`을 부를 때마다 자체 키·challenge·요청 제한 카운터를 가진 독립된 앱이 된다.
- `core/`의 래퍼(`PasswordHasher`, `TokenService`, `TransportCrypto`, `ChallengeStore`, `RateLimiter`, `KeyCipher`, `OutboundClient`)는 데코레이터 없는 순수 클래스로 두고 `core.module.ts`의 `useFactory`로 등록한다. Nest 없이 단위 테스트할 수 있어야 한다.
- 클래스가 아닌 값(설정·로거·저장소)은 심볼 토큰과 `@Inject(TOKEN)`으로 주입한다. 인터페이스 타입 생성자 인자에는 반드시 `@Inject`를 붙인다.

## 저장소 (DB 연결 지점)
- service·controller는 저장소 계약(인터페이스)만 알고 구현은 모른다.
- DB 구현을 바꿀 때 고치는 곳은 `repositories/index.ts`와 구현 파일뿐이어야 한다. 다른 계층을 고쳐야 하면 계약이 새고 있는 것이므로 먼저 보고한다.
- 모든 구현(Prisma·인메모리)은 계약 테스트(`describeRepositoryContract`)를 통과해야 한다.
- 계약을 바꾸면 인메모리 구현, 계약 테스트, `docs/architecture/data.md`를 함께 고친다.
- `RefreshTokenRepository.revoke`는 원자적이어야 하고 실제로 폐기한 호출에만 `true`를 돌려준다 (`UPDATE ... WHERE token_hash = $1 AND revoked_at IS NULL`). 재사용 탐지가 이 반환값에 의존한다.
- 원시 SQL에 사용자 입력을 직접 넣지 않는다 (Prisma 쿼리·바인드 파라미터).
- 스키마를 바꾸면 마이그레이션을 만들고 `docs/architecture/data.md`의 ERD를 함께 고친다.

## 네이밍·스타일
- 파일: `kebab-case.ts`, feature 파일 `<기능>.<역할>.ts`, Nest 구성 요소 `<이름>.<종류>.ts`
- 함수·변수 `camelCase`, 클래스 `PascalCase`, 상수 `UPPER_SNAKE_CASE`
- 들여쓰기 2칸, 세미콜론, 작은따옴표. 공개 함수·클래스에 JSDoc으로 역할을 적는다 (주석·JSDoc은 한국어)
- `console.*`, Nest `Logger` 직접 사용 금지. `core/logger.ts`의 `AppLogger`를 주입받아 쓴다.

## API 설계
- 경로: 모든 엔드포인트는 `/api/` 하위 (인증 `/api/auth/*`). 계약은 `docs/architecture/api.md`
- 상태 코드는 명시한다 (생성 201, 본문 없음 204, 검증 실패 400, 인증 실패 401, 중복 409, 요청 과다 429). `@Post()`의 기본 201이 아니면 `@HttpCode()`로 지정한다.
- 에러 응답은 하나로 통일한다: `{ "error": { "code", "message", "details?" } }`. 클라이언트에 보일 에러는 `AppError`로 던지고 코드는 `core/errors.ts`의 `ERROR_CODES`에 더한다. Nest `HttpException` 계열을 던지지 않는다. 그 밖의 예외는 전역 필터가 500으로 응답하고 내부 정보를 싣지 않는다.
- 응답 본문에 `passwordHash`, 토큰 원문·해시, AI 키 원문·암호문을 넣지 않는다. 사용자는 `toPublicUser`, 연결은 `toConnectionSummary`를 거친다.
- 응답 형식을 바꾸면 `packages/contracts`의 zod 스키마를 함께 고치고 웹 영향을 보고한다.
- 입력은 zod 파이프로 검증하고 service에는 검증된 값만 넘긴다.
- 비밀번호가 담긴 요청은 전송 암호화 봉투만 받는다. 평문 우회 경로를 만들지 않는다.
- 쿠키·헤더를 직접 다룰 때는 `@Res({ passthrough: true })`를 쓴다.

## AI 키·나가는 요청·AI 서버
- AI 키는 받자마자 `KeyCipher`로 암호화해 저장하고, 원문은 AI 서버 요청을 만드는 동안만 메모리에 둔다. 로그·응답·감사 로그·에러에 넣지 않는다.
- 회원이 넣은 주소(OpenAI 호환)로 나가는 요청은 `OutboundClient`로만 보낸다 (https만, 사설·루프백·링크 로컬·메타데이터 대역 거부, 검사한 IP로만 연결, 리다이렉트 안 따름, 시간·크기 상한). `fetch`를 직접 쓰지 않는다.
- AI 서버는 `AI_SERVER_URL`로만 부르고 `X-Internal-Token`을 붙인다. SSE는 그대로 중계하고, 생성 파일은 경로·import를 검증한 뒤 내보낸다.

## 감사 로그
- 계정·연결 변경 이벤트를 `AuditLog`에 추가만 한다 (`docs/architecture/data.md`의 이벤트 목록). 키·비밀번호·토큰·프롬프트·응답 본문은 넣지 않고, 접속 정보는 IP 앞부분만 넣는다.

## 비동기
- 요청 처리 경로에서 동기 블로킹 API(`bcrypt.hashSync`, `fs.readFileSync` 등)를 쓰지 않는다. 기동 시 1회는 예외.
- 미들웨어 오류는 `next(error)`로 넘긴다.

## 설정·환경 변수
- 환경 변수는 `src/core/config.ts`에서만 읽는다. `loadConfig(env)`는 순수 함수로 둔다.
- 새 환경 변수는 `apps/api/.env.example`과 `docs/architecture/infrastructure.md`의 환경 변수 표를 함께 고친다. 값은 적지 않는다.
- 개발 환경은 환경 변수 없이 실행될 수 있어야 하고, 운영(`NODE_ENV=production`)은 필수 값이 없으면 기동에 실패한다.

## Testing
- Vitest + supertest. API 테스트는 `await createTestApp()`으로 테스트마다 격리된 앱(자체 저장소·키·요청 제한 카운터)을 만든다.
- 자격 증명을 보내는 테스트는 `sealEnvelope`로 실제와 같은 암호화 본문을 만든다. 암호화를 우회하는 테스트용 뒷문을 서버에 만들지 않는다.
- 테스트에서는 `BCRYPT_ROUNDS=4`로 속도를 낸다. 운영 기본값을 낮추지 않는다.
- 저장소 계약 테스트는 인메모리와 Prisma(테스트 DB) 구현 모두에 돌린다.
- 인증이 필요한 엔드포인트는 성공·401 케이스를 모두 테스트한다. 보안 회귀 테스트를 유지한다: 평문 거부, 재전송 거부, 토큰 재사용 탐지, 동일한 실패 응답, SSRF 거부, 키 원문 비노출.
- 외부 AI 공급사·AI 서버 호출은 모킹한다.

## API 문서 (Swagger)
- 개발 환경에서만 `/api/docs`로 연다. 운영에서는 켜지 않고, 환경 변수로 켜는 경로를 만들지 않는다.
- 새 엔드포인트에는 `@ApiOperation`, `@ApiResponse`(성공·에러)를 붙인다. 문서용 클래스는 `<기능>.docs.ts`에 둔다.

## 로깅
- `core/logger.ts`(Nest `ConsoleLogger` 래퍼). 개발은 기본 텍스트, 운영은 JSON 라인.
- 요청 로그는 요청당 한 줄: 메서드, 경로, 상태 코드, 소요 시간. 쿼리 스트링·헤더·본문은 남기지 않는다.
- 기록 금지: 비밀번호, 토큰, 복호화된 본문, AI 키, 프롬프트·대화·요청 사항·AI 응답 본문, 개인정보.
