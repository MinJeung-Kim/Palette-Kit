# 인프라

서버 구조 전환(#50, ADR 0011) 이후의 인프라다. **배포 방식은 기능 구현이 끝난 뒤 정한다.** 이 문서는 로컬 개발 환경, 서버 사이 네트워크 규칙, 보안 헤더·CSP, 로그, CI를 다룬다.
접속 정보, 계정, 시크릿 값은 적지 않는다. 환경 변수는 이름까지만 적는다.

## 환경
| 환경 | 용도 | 구성 |
| --- | --- | --- |
| local | 개발 | 웹 `pnpm --filter web dev`(Vite, `/api`를 API 서버로 프록시), API `pnpm --filter api dev`, AI `uv run` (FastAPI), PostgreSQL은 Docker Compose. `localhost`는 Secure Context |
| test (CI) | 자동 검사 | GitHub Actions에서 PostgreSQL 서비스 컨테이너 + 세 앱 빌드·테스트. 실제 AI 공급사는 부르지 않는다 (모킹) |
| prod | 운영 | `미정` (기능 구현 후) |

## 로컬 구성
```mermaid
flowchart LR
  Browser[브라우저<br/>localhost:5173] -- "/api (Vite 프록시)" --> API[API 서버<br/>localhost:3000]
  API --> DB[(PostgreSQL<br/>Docker Compose)]
  API -- "X-Internal-Token" --> AIS[AI 서버<br/>localhost:8000]
  AIS --> LLM[AI 공급사 · 개발자 본인 키]
```
- 포트는 예시다. 구현할 때 `.env.example`에 적는다.
- 웹이 API를 같은 출처(`/api`)로 부르게 해서 리프레시 쿠키(SameSite=Strict) 설정을 운영과 같게 두고 CORS를 열지 않는다 (AuthBase와 같은 방식). 운영에서도 웹과 API를 같은 출처(리버스 프록시·CDN 경로 라우팅)로 두는 것을 전제로 한다.

## 환경 변수 (이름만)
| 이름 | 쓰는 곳 | 설명 |
| --- | --- | --- |
| `DATABASE_URL` | API | PostgreSQL 연결 문자열 |
| `KEY_ENCRYPTION_KEYS` | API | AI 키 암호화 마스터 키 목록(버전별, 32바이트). 운영은 KMS 검토 |
| `KEY_ENCRYPTION_ACTIVE_VERSION` | API | 새로 암호화할 때 쓸 마스터 키 버전 |
| `JWT_ACCESS_SECRET` | API | 액세스 토큰 서명 비밀 (운영 필수, 32자 이상) |
| `JWT_ACCESS_TTL_SECONDS` · `JWT_ISSUER` · `REFRESH_TTL_SECONDS` | API | 토큰 수명(기본 900초 · 7일)·발급자 |
| `BCRYPT_ROUNDS` | API | bcrypt cost (기본 12, 운영 최소 10) |
| `TRANSPORT_PRIVATE_KEY_PATH` · `TRANSPORT_CHALLENGE_TTL_SECONDS` | API | 전송 암호화 RSA 개인키 PEM 경로(없으면 시작할 때마다 새 키), challenge 수명 |
| `REQUIRE_HTTPS` · `TRUST_PROXY` · `COOKIE_SECURE` | API | HTTPS 강제, 프록시 단계 수, 쿠키 Secure (운영 기본 true) |
| `RATE_LIMIT_WINDOW_SECONDS` · `RATE_LIMIT_CREDENTIAL_MAX` · `RATE_LIMIT_GENERAL_MAX` | API | 요청 제한 |
| `AI_SERVER_URL` | API | AI 서버 내부 주소 |
| `INTERNAL_TOKEN` | API·AI | 서버 사이 공유 비밀 |
| `LOG_LEVEL` | API·AI | 로그 수준 |

- `.env*`는 커밋하지 않는다. `.env.example`에 이름만 둔다.
- 브라우저 번들에 들어가는 변수(`VITE_*`)에는 비밀 값을 넣지 않는다. AI 공급사 키는 회원이 런타임에 등록하므로 환경 변수로 넣지 않는다.

## 배포·CI/CD
- 배포: `미정` (기능 구현 후). 정할 때 고려할 것: 웹 정적 파일 + API·AI 컨테이너 + 관리형 PostgreSQL, 같은 출처 경로 라우팅, AI 서버는 내부망만, 마스터 키는 KMS·시크릿 관리 서비스, 장기 액세스 키 대신 OIDC (ADR 0004의 원칙 유지).
- CI (GitHub Actions, PR·`main` 푸시):
  - 웹: lint · typecheck · test · build · E2E(Chromium)
  - API: lint · typecheck · test(PostgreSQL 서비스 컨테이너, 마이그레이션 적용) · build
  - AI: ruff · mypy · pytest (공급사 호출 모킹)
  - Actions는 커밋 해시로 고정한다. 시크릿은 CI에 두지 않는다(테스트용 마스터 키·내부 토큰은 테스트 안에서 만든다).
- 로컬에서 운영 리소스를 바꾸는 명령은 하네스에서 차단한다 (`../../.claude/settings.json`, 배포를 정할 때 갱신).

## 네트워크·보안
- HTTPS 필수 (운영). 웹·API는 같은 출처로 둔다.
- AI 서버는 외부에 열지 않는다. API 서버만 `X-Internal-Token`으로 부른다. 배포를 정할 때 내부망·보안 그룹으로 한 번 더 막는다.
- 나가는 요청(SSRF 방어): 회원이 넣은 OpenAI 호환 주소는 https만 받고, DNS로 푼 IP가 사설(10/8·172.16/12·192.168/16)·루프백·링크 로컬(169.254/16, 클라우드 메타데이터 포함)·CGNAT·IPv6 내부 대역이면 거부한다. 검사한 IP로만 연결하고(DNS 재바인딩 방지) 리다이렉트를 따르지 않는다. 응답 크기·시간 상한을 둔다. API·AI 서버 모두 같은 규칙.
- 인증 (AuthBase): 액세스 토큰은 `Authorization: Bearer` 헤더로만, 리프레시 쿠키는 `HttpOnly; Secure; SameSite=Strict; Path=/api/auth`. 비밀번호 본문은 전송 암호화. 로그인·가입 요청 제한. 운영에서는 HTTPS가 아닌 요청을 거부한다(`REQUIRE_HTTPS`).
- CORS: 웹과 API가 같은 출처라 CORS를 열지 않는다 (다른 출처 요청 거부).
- 앱 CSP (웹 응답 헤더, 서버 전환 후):
  ```text
  default-src 'self';
  script-src 'self';
  style-src 'self';
  img-src 'self' data:;
  font-src 'self';
  connect-src 'self';
  frame-src 'self';
  object-src 'none';
  base-uri 'none';
  form-action 'none';
  frame-ancestors 'none';
  require-trusted-types-for 'script';
  trusted-types 'none';
  ```
  - `connect-src 'self'`: 브라우저는 같은 출처 `/api`만 부른다. AI 공급사 주소를 허용하지 않으므로 XSS가 나도 브라우저에서 외부로 데이터를 보낼 통로가 없다. 브라우저에는 AI 키도 없다.
  - `script-src 'self'`·Trusted Types·`style-src 'self'`의 이유는 지금과 같다 (인라인·`eval`·외부 스크립트 차단, 위험한 DOM 함수 차단).
  - 리프레시 쿠키는 httpOnly라 스크립트가 읽지 못하고 액세스 토큰은 메모리에만 있지만, XSS가 나면 그 페이지에서 API를 대신 부를 수는 있다. 그래서 CSP·`innerHTML` 금지·실행형 프리뷰 격리를 그대로 지킨다.
- API 응답 헤더: `Cache-Control: no-store`(인증 응답), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`.
- 실행용 페이지 CSP (#39, ADR 0010): `runner.html`·`runner.js`는 Vite 플러그인(`vite.config.ts`)이 `src/runner/`로 만든다. 이 두 경로에는 운영에서도 경로별로 아래 응답 헤더 정책을 따로 건다 (배포 방식을 정할 때 경로 라우팅에 반영). 앱 CSP를 함께 걸면 두 정책이 모두 적용돼 실행 코드가 막히므로 이 경로에는 앱 CSP를 걸지 않는다. 같은 정책을 `runner.html`의 `<meta http-equiv>`에도 넣고, 개발·미리 보기 서버도 이 헤더를 붙인다 (`frame-ancestors`는 헤더로만 동작). 미리 보기 서버(`pnpm preview`, E2E 대상)는 앱 경로에 위 앱 CSP도 붙여 운영과 같은 조건으로 검증한다. 정책 값은 `apps/web/src/runner/runnerPage.ts`·`apps/web/vite.config.ts`와 이 문서를 함께 고친다.
  ```text
  default-src 'none';
  script-src 'self' 'unsafe-inline' data:;
  style-src 'unsafe-inline';
  img-src data:;
  font-src data:;
  media-src data:;
  connect-src 'none';
  frame-src 'self' about:;
  form-action 'none';
  base-uri 'none';
  object-src 'none';
  frame-ancestors 'self';
  ```
  - 실행용 페이지는 앱이 `sandbox="allow-scripts"`(`allow-same-origin` 없음)로 열어 opaque origin이 된다. 앱 출처의 저장소(API 키)·DOM에 접근하지 못한다. `'unsafe-inline'`·`data:`는 이 출처 없는 문서에서만 허용한다.
  - `connect-src 'none'`·외부 `img-src` 없음: 실행 코드가 외부로 요청을 보내지 못한다.
  - 앱 CSP에는 `frame-src 'self'`를 명시한다 (지금은 `default-src 'self'`로 같은 효과).
- 그 밖의 보안 응답 헤더: `Strict-Transport-Security`(HTTPS 강제), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy: same-origin`, `Permissions-Policy`(카메라·마이크·위치 등 쓰지 않는 기능 끄기)
- 그 밖의 보안 응답 헤더(웹): `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy: same-origin`, `Permissions-Policy`(카메라·마이크·위치 등 끄기).
- XSS 대응: ① 실행을 막는다(CSP·Trusted Types·코드 규칙) ② 실행돼도 꺼낼 것이 적게 한다(브라우저에 AI 키 없음, 리프레시 쿠키 httpOnly, 액세스 토큰은 메모리에만 15분) ③ 피해를 줄인다(키 사용 한도 안내, 키 바꾸기·삭제, 감사 로그).
- 웹 폰트: 앱 번들에 넣어 같은 출처에서 제공한다.

## 모니터링·로깅
- 애플리케이션 로그: API는 AuthBase `core/logger.ts`(요청마다 메서드·경로·상태·시간만), AI는 표준 logging(JSON). 요청 id로 웹 → API → AI 요청을 이어 볼 수 있게 한다.
- 로그에 넣지 않는 것: 키, 비밀번호, 액세스·리프레시 토큰, 쿠키·`Authorization`·`X-Internal-Token` 헤더, 쿼리 스트링, 프롬프트·대화·요청 사항·AI 응답 본문, wiki 본문. 상태 코드·공급사 종류·모델·글자 수·소요 시간 같은 메타 정보만 쓴다. API는 처음부터 헤더·본문을 기록하지 않고, AI 서버는 로그 필터로 강제한다.
- 감사 로그는 애플리케이션 로그와 따로 DB에 둔다 (`data.md`).
- 지표·알림·로그 보존: `미정` (배포 때).

## 미정·확인 필요
- 미정: 배포 방식·운영 환경·도메인 (기능 구현 후)
- 미정: 로그 보존·지표·알림 (배포 때)
- 미정: 마스터 키 보관 (운영은 KMS 등 시크릿 관리 서비스를 제안)
