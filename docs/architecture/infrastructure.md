# 인프라

접속 정보, 계정, 시크릿 값은 적지 않는다. Secrets 이름까지만 적는다.

## 환경
| 환경 | 용도 | 차이점 |
| --- | --- | --- |
| local | 개발 | `pnpm dev`. `localhost`는 Secure Context로 취급되어 Web Crypto API가 동작한다 |
| dev | 통합 테스트 | `미정` (설계에 없음) |
| prod | 운영 | S3 + CloudFront, HTTPS(ACM), CSP 응답 헤더 적용 |

서버·DB가 없으므로 환경별 차이는 배포 대상(버킷·배포 ID)과 응답 헤더뿐이다. AI 공급사 키는 사용자가 런타임에 입력하므로 환경 변수로 주입하지 않는다.

## 배포 구성도
```mermaid
flowchart LR
  Dev[개발자] -- "main 푸시" --> GH[GitHub Actions]
  GH -- "OIDC 토큰" --> IAM[IAM 배포 역할<br/>임시 자격 증명]
  GH -- "pnpm install · build" --> Dist[dist/]
  Dist -- "s3 sync --delete" --> S3[(S3 Private 버킷<br/>ap-northeast-2)]
  GH -- "invalidation /index.html" --> CF[CloudFront<br/>OAC · ACM · CSP]
  S3 -- OAC --> CF
  R53[Route 53] --> CF
  User[사용자 브라우저] -- HTTPS --> R53
```

## 배포·CI/CD
- 트리거: `main` 브랜치 푸시
- 파이프라인 (`.github/workflows/deploy.yml`):
  1. checkout, Node 20 설정
  2. 의존성 설치·빌드 — 설계 예시는 `npm ci`·`npm run build`지만 이 프로젝트는 pnpm을 쓴다 (`pnpm install --frozen-lockfile`, `pnpm build`)
  3. AWS 인증: **GitHub OIDC**. 워크플로에 `permissions: id-token: write`를 주고, `aws-actions/configure-aws-credentials`에 `role-to-assume`으로 배포 전용 IAM 역할을 지정한다. 장기 액세스 키를 쓰지 않는다.
  4. `aws s3 sync dist/ s3://<버킷> --delete`
  5. CloudFront 무효화: `/index.html` (Vite 빌드 산출물은 파일명에 해시가 붙으므로 `index.html`만 무효화한다)
- IAM 역할 신뢰 정책: GitHub OIDC 공급자(`token.actions.githubusercontent.com`)를 신뢰하고, 이 저장소의 `main` 브랜치에서 온 요청만 허용한다 (`sub` 조건).
- IAM 역할 권한: 대상 버킷의 객체 읽기·쓰기·삭제·목록, 대상 CloudFront 배포의 무효화 생성만 허용한다.
- GitHub에 둘 값: `AWS_DEPLOY_ROLE_ARN`, `S3_BUCKET_NAME`, `CLOUDFRONT_DIST_ID` (비밀 값이 아니므로 Variables 또는 Secrets). `AWS_ACCESS_KEY_ID`·`AWS_SECRET_ACCESS_KEY`는 만들지 않는다.
- 배포 전 검증(lint·typecheck·test) 단계: `미정` (설계 예시에는 빌드만 있다)
- 롤백: `미정` (설계에 없음)
- 로컬에서 운영 버킷을 바꾸는 `aws s3 sync`·`rm`·`rb`는 하네스에서 차단한다 (`../../.claude/settings.json`).

## 네트워크·보안
- 도메인: Route 53 (도메인 이름 `미정`)
- TLS: ACM 무료 인증서, CloudFront에서 HTTPS 강제. Web Crypto API가 Secure Context에서만 동작하므로 HTTP 접근을 허용하지 않는다.
- 접근 제어: S3 퍼블릭 액세스 전면 차단, CloudFront OAC로만 읽기 허용. 사내·팀 도구지만 CloudFront URL 자체의 접근 제한은 `미정`이다 (아래 질문).
- 외부 링크: 추천 결과의 레퍼런스 사이트는 `<a target="_blank" rel="noopener noreferrer">`로만 연다. 앱이 그 사이트에 요청을 보내지 않으므로 CSP `connect-src`에 추가하지 않는다.
- SPA 라우팅: CloudFront 사용자 정의 오류 응답으로 `403`·`404`를 `/index.html` + `200`으로 반환.
- CSP 응답 헤더 (CloudFront 응답 헤더 정책):
  ```text
  default-src 'self';
  script-src 'self';
  style-src 'self';
  img-src 'self' data:;
  font-src 'self';
  connect-src 'self' https://api.anthropic.com https://api.openai.com https://generativelanguage.googleapis.com;
  frame-src 'self';
  object-src 'none';
  base-uri 'none';
  form-action 'none';
  frame-ancestors 'none';
  require-trusted-types-for 'script';
  trusted-types 'none';
  ```
  - `script-src 'self'`: 인라인 스크립트·`eval`·외부 스크립트를 막는다. XSS 방어의 핵심이다.
  - `connect-src`·`img-src`: 스크립트가 실행되더라도 키를 외부로 보내는 통로(fetch, 이미지 요청)를 막는다. 새 외부 도메인 추가는 확인 후에만 한다.
  - `style-src 'self'`: 프리뷰는 스크립트로 CSS 변수 값을 바꾸므로(CSSOM) `'unsafe-inline'` 없이 동작한다.
  - Trusted Types: `innerHTML` 같은 위험한 DOM 함수에 문자열을 넣는 것을 브라우저가 거부한다. Chromium 계열에서 동작하고, 지원하지 않는 브라우저는 무시한다. 정책을 만들지 않으므로(`'none'`) 이를 필요로 하는 라이브러리는 넣지 않는다.
  - 위반 보고(`report-to`)는 수집 서버가 필요해 쓰지 않는다.
- 실행용 페이지 CSP (#39, ADR 0010): `runner.html`·`runner.js`는 Vite 플러그인(`vite.config.ts`)이 `src/runner/`로 만든다. 이 두 경로에는 CloudFront 캐시 동작(경로 패턴)을 따로 두고 아래 응답 헤더 정책을 건다. 앱 CSP를 함께 걸면 두 정책이 모두 적용돼 실행 코드가 막히므로 이 경로에는 앱 CSP를 걸지 않는다. 같은 정책을 `runner.html`의 `<meta http-equiv>`에도 넣고, 개발·미리 보기 서버도 이 헤더를 붙인다 (`frame-ancestors`는 헤더로만 동작). 미리 보기 서버(`pnpm preview`, E2E 대상)는 앱 경로에 위 앱 CSP도 붙여 운영과 같은 조건으로 검증한다. 정책 값은 `src/runner/runnerPage.ts`·`vite.config.ts`와 이 문서를 함께 고친다.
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
- XSS 대응 전략은 세 겹이다: ① 실행 자체를 막는다(위 CSP·Trusted Types·코드 규칙) ② 실행돼도 키를 못 꺼내게 한다(키 보관 출처 분리, ADR 0007 제안) ③ 꺼내 가도 피해를 작게 한다(키 사용 한도 안내, 기본 세션 저장).
- 웹 폰트: Noto Sans Korean·IBM Plex Mono 파일을 앱 번들에 넣어 같은 출처에서 제공한다. 외부 폰트 서버로 요청하지 않으므로 CSP에 폰트 도메인을 추가하지 않고, 사용자 정보가 폰트 서버로 나가지 않는다.
- CORS: 서버가 없으므로 설정 대상 없음. AI 공급사가 브라우저 직접 호출을 허용해야 한다 (`api.md`).

## 모니터링·로깅
- 설계에 없다. 서버 로그가 없고, 클라이언트 에러 수집 도구도 개인정보 규칙상 확인 후에만 추가한다.
- CloudFront 접근 로그는 켜지 않는다. 접속 IP도 개인정보 범주이고, 지금 규모에서는 기본 지표로 충분하다.

## 미정·확인 필요
- 미정: dev(스테이징) 환경 — 별도 버킷·배포를 둘까요, prod만 운영할까요?
- 미정: 배포 전 lint·typecheck·test를 CI에서 실행할까요? (권장)
- 미정: 롤백 방법 — S3 버전 관리 활성화 후 이전 버전 복원, 또는 이전 커밋 재배포 중 무엇으로 할까요?
- 미정: 사내 접근 제한 — CloudFront URL을 사내 IP·VPN으로 제한할까요(AWS WAF IP 허용 목록 등), 공개 URL로 둘까요? WAF는 월 비용이 추가된다.
- 미정: 도메인 이름
