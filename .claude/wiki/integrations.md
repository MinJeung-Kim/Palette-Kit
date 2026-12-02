# 외부 연동

API 키·토큰 값은 적지 않는다. PaletteKit은 서버가 없으므로 AI 공급사 키는 환경 변수가 아니라 사용자가 런타임에 입력한다 (`rules/security.md`의 BYOK 규칙).
모델 ID와 API 세부 사항은 자주 바뀐다. 구현·수정 시 공식 문서로 다시 확인하고, 아래 내용과 다르면 이 문서를 고친다.

## 공통 (AI 공급사)
- 래퍼 위치: `src/adapters/aiAdapter.ts`(공통 인터페이스, 안전 JSON 파서) + 공급사별 어댑터
- 호출 방식: 브라우저에서 공급사 API를 직접 호출(CORS), SSE 스트리밍
- CSP: 아래 엔드포인트 도메인이 CloudFront CSP `connect-src`에 있어야 한다
- 공통 에러 처리: 401(잘못된 키) → 키 재입력 모달, 429(한도·크레딧) → 한도 안내 토스트

## Anthropic Claude
- 용도: 모드 B 팔레트 추천, 프로토타입 코드 생성
- 공식 문서: https://docs.anthropic.com
- 래퍼 위치: `src/adapters/claudeAdapter.ts`
- 엔드포인트: `https://api.anthropic.com/v1/messages`
- 필수 헤더: `x-api-key`, `anthropic-version`, 브라우저 직접 호출용 `anthropic-dangerous-direct-browser-access: true`
- 모델: 설계 문서 예시(`claude-sonnet-4-20250514`, `claude-3-7-sonnet-latest`)는 구 버전이다. 구현 시 공식 모델 목록에서 확인해 상수로 둔다.
- 제약: 출력 토큰 한도(`max_tokens`)에 걸리면 JSON이 잘린다 → 생성 파일 수 제한(`wiki/domain.md`)

## OpenAI
- 용도: 위와 같음
- 공식 문서: https://platform.openai.com/docs
- 래퍼 위치: `src/adapters/openaiAdapter.ts`
- 엔드포인트: `https://api.openai.com/v1/chat/completions` (설계 기준)
- 옵션: `response_format: { type: "json_object" }`
- 모델: 설계 예시 `gpt-4o`, `gpt-4.1`, `o3-mini`. 구현 시 공식 문서로 확인한다.

## Google Gemini
- 용도: 위와 같음
- 공식 문서: https://ai.google.dev/gemini-api/docs
- 래퍼 위치: `src/adapters/geminiAdapter.ts`
- 엔드포인트: `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` (스트리밍은 별도 메서드. 구현 시 확인)
- 옵션: `responseMimeType: "application/json"`
- 모델: 설계 예시 `gemini-2.5-pro`, `gemini-2.5-flash`. 구현 시 공식 문서로 확인한다.

## 브라우저 API
### File System Access API
- 용도: 로컬 폴더 연결, `wiki/` 읽기·시딩, 생성 파일 쓰기
- 래퍼 위치: `src/core/fsWriter.ts`, `src/core/wikiRagEngine.ts`
- 제약: Chromium 계열(Chrome, Edge 등)만 지원. Secure Context(HTTPS 또는 localhost) 필요. 사용자 제스처(클릭)에서만 `showDirectoryPicker` 호출 가능. 시스템 루트·민감 폴더는 `SecurityError`
- 폴백: JSZip 다운로드 (`src/lib/`의 래퍼)

### Web Crypto API
- 용도: "키 기억하기" 시 API 키 AES-GCM 암호화
- 래퍼 위치: `src/core/apiKeyVault.ts`
- 제약: Secure Context 필요. 암호화 키 생성·보관 방식은 `미정` (설계에 없음. 구현 전 확인)

## AWS (배포)
- 용도: 정적 번들 호스팅
- 구성: Route 53 → CloudFront(ACM 인증서, OAC, CSP 응답 헤더, SPA용 403/404 → `/index.html` 200) → S3(Private)
- 리전: `ap-northeast-2` (설계 기준)
- 배포: GitHub Actions `.github/workflows/deploy.yml` (main 푸시 시 빌드 → `s3 sync --delete` → `/index.html` 무효화)
- Secrets 이름: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `S3_BUCKET_NAME`, `CLOUDFRONT_DIST_ID`
- 주의: 설계 예시 워크플로는 `npm ci`를 쓰지만 이 프로젝트는 pnpm을 쓴다. 구현 시 pnpm으로 작성한다.
