# 인프라

접속 정보, 계정, 시크릿 값은 적지 않는다. Secrets 이름까지만 적는다.

## 환경
| 환경 | 용도 | 차이점 |
| --- | --- | --- |
| local | 개발 | `pnpm dev`. `localhost`는 Secure Context로 취급되어 File System Access API·Web Crypto API가 동작한다 |
| dev | 통합 테스트 | `미정` (설계에 없음) |
| prod | 운영 | S3 + CloudFront, HTTPS(ACM), CSP 응답 헤더 적용 |

서버·DB가 없으므로 환경별 차이는 배포 대상(버킷·배포 ID)과 응답 헤더뿐이다. AI 공급사 키는 사용자가 런타임에 입력하므로 환경 변수로 주입하지 않는다.

## 배포 구성도
```mermaid
flowchart LR
  Dev[개발자] -- "main 푸시" --> GH[GitHub Actions]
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
  3. AWS 자격 증명 설정 (`aws-actions/configure-aws-credentials`)
  4. `aws s3 sync dist/ s3://<버킷> --delete`
  5. CloudFront 무효화: `/index.html` (Vite 빌드 산출물은 파일명에 해시가 붙으므로 `index.html`만 무효화한다)
- Secrets: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `S3_BUCKET_NAME`, `CLOUDFRONT_DIST_ID`
- 배포 전 검증(lint·typecheck·test) 단계: `미정` (설계 예시에는 빌드만 있다)
- 롤백: `미정` (설계에 없음)
- 로컬에서 운영 버킷을 바꾸는 `aws s3 sync`·`rm`·`rb`는 하네스에서 차단한다 (`../../.claude/settings.json`).

## 네트워크·보안
- 도메인: Route 53 (도메인 이름 `미정`)
- TLS: ACM 무료 인증서, CloudFront에서 HTTPS 강제. File System Access API·Web Crypto API가 Secure Context에서만 동작하므로 HTTP 접근을 허용하지 않는다.
- 접근 제어: S3 퍼블릭 액세스 전면 차단, CloudFront OAC로만 읽기 허용.
- SPA 라우팅: CloudFront 사용자 정의 오류 응답으로 `403`·`404`를 `/index.html` + `200`으로 반환.
- CSP 응답 헤더:
  ```text
  connect-src 'self' https://api.anthropic.com https://api.openai.com https://generativelanguage.googleapis.com;
  ```
  XSS로 키가 다른 서버로 유출되는 것을 막는 핵심 방어다. 새 외부 도메인 추가는 확인 후에만 한다.
- CORS: 서버가 없으므로 설정 대상 없음. AI 공급사가 브라우저 직접 호출을 허용해야 한다 (`api.md`).

## 모니터링·로깅
- 설계에 없다. 서버 로그가 없고, 클라이언트 에러 수집 도구도 개인정보 규칙상 확인 후에만 추가한다.
- `미정`: CloudFront 기본 지표·접근 로그를 쓸지

## 미정·확인 필요
- 미정: dev(스테이징) 환경 — 별도 버킷·배포를 둘까요, prod만 운영할까요?
- 미정: 배포 전 lint·typecheck·test를 CI에서 실행할까요? (권장)
- 미정: 롤백 방법 — S3 버전 관리 활성화 후 이전 버전 복원, 또는 이전 커밋 재배포 중 무엇으로 할까요?
- 미정: AWS 인증 방식 — 설계는 장기 액세스 키(Secrets)를 쓴다. GitHub OIDC + IAM 역할로 바꿀까요? (장기 키 유출 위험 제거)
- 미정: CSP의 나머지 지시어(`default-src`, `script-src`, `style-src`, `font-src` 등) — 설계에는 `connect-src`만 있다. 프리뷰가 인라인 `style`로 CSS 변수를 주입하므로 `style-src` 설정 시 함께 고려해야 한다.
- 미정: 웹 폰트(Noto Sans Korean, IBM Plex Mono)를 번들에 포함할지 외부 CDN에서 받을지 — 외부 CDN이면 CSP에 도메인 추가가 필요하다.
- 미정: 도메인 이름
