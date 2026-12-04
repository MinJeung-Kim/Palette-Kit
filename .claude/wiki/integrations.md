# 외부 연동

API 키·토큰 값은 적지 않는다. PaletteKit은 서버가 없으므로 AI 공급사 키는 환경 변수가 아니라 사용자가 런타임에 입력한다 (`rules/security.md`의 BYOK 규칙).
모델 ID와 API 세부 사항은 자주 바뀐다. 구현·수정 시 공식 문서로 다시 확인하고, 아래 내용과 다르면 이 문서를 고친다.

## 공통 (AI 공급사)
- 래퍼 위치: `src/adapters/aiAdapter.ts`(공통 인터페이스, 안전 JSON 파서) + 공급사별 어댑터
- 호출 방식: 브라우저에서 공급사 API를 직접 호출(CORS), SSE 스트리밍. SSE 파싱은 `src/lib/sse.ts`, 스트림 요청은 `src/lib/http.ts`의 `requestEventStream`, 공통 실행·에러 분류는 `aiAdapter.ts`의 `runChatStream`이 맡고, 어댑터는 요청 본문과 이벤트 해석만 정한다
- AI 채팅 응답 검증: `src/adapters/chatReply.ts`의 `parseChatReply` (안전 JSON 추출 → zod)
- CSP: 아래 엔드포인트 도메인이 CloudFront CSP `connect-src`에 있어야 한다
- 공통 에러 처리: 401(잘못된 키) → 키 재입력 모달, 429(한도·크레딧) → 한도 안내 토스트
- 연결 테스트: 각 공급사의 모델 조회 API(`GET .../models/{모델}`)를 호출한다. 토큰을 쓰지 않아 비용이 없고, 키와 모델 사용 가능 여부를 함께 확인한다. 세 공급사 모두 브라우저 직접 호출(CORS)을 허용한다

## Anthropic Claude
- 용도: 모드 B 팔레트 추천, 프로토타입 코드 생성
- 공식 문서: https://docs.anthropic.com
- 래퍼 위치: `src/adapters/claudeAdapter.ts`
- 엔드포인트: `https://api.anthropic.com/v1/messages`
- 필수 헤더: `x-api-key`, `anthropic-version`, 브라우저 직접 호출용 `anthropic-dangerous-direct-browser-access: true`
- 모델: `claude-sonnet-5-5`(기본), `claude-opus-5-5`, `claude-haiku-5-5`. 목록은 `src/core/aiProviders.ts` (공식 문서: https://platform.claude.com/docs/en/about-claude/models/overview)
- 제약: 출력 토큰 한도(`max_tokens`)에 걸리면 JSON이 잘린다 → 생성 파일 수 제한(`wiki/domain.md`)
- JSON 응답 옵션이 없어 시스템 프롬프트로 JSON만 내도록 강제한다. 시스템 프롬프트는 최상위 `system` 필드로 보낸다.
- 스트리밍 (https://platform.claude.com/docs/en/build-with-claude/streaming): `message_start` → `content_block_delta`(`delta.type: text_delta`, `delta.text`) 반복 → `message_delta`(`delta.stop_reason`) → `message_stop`. 사이에 `ping`이 온다. `stop_reason: max_tokens`면 잘린 것이다. 스트림 중간에 `event: error`(예: `overloaded_error`, HTTP 529에 해당)가 올 수 있다.

## OpenAI
- 용도: 위와 같음
- 공식 문서: https://platform.openai.com/docs
- 래퍼 위치: `src/adapters/openaiAdapter.ts`
- 엔드포인트: `https://api.openai.com/v1/chat/completions` (설계 기준)
- 옵션: `response_format: { type: "json_object" }`
- 모델: `gpt-6.2-sol`(기본, 공식 가이드의 "대부분의 API 작업" 시작 모델), `gpt-6.2-astra`(플래그십), `gpt-6-luna`(저비용). 셋 다 Chat Completions·스트리밍 지원 (공식 문서: https://developers.openai.com/api/docs/models)
- 요청 (Chat Completions 레퍼런스 https://developers.openai.com/api/reference/resources/chat 로 확인):
  - 출력 한도는 `max_completion_tokens`를 쓴다. `max_tokens`는 폐기 예정이고 일부 모델과 호환되지 않는다.
  - `response_format: { type: "json_object" }`를 지원한다. 메시지에서 JSON을 내라고 지시해야 JSON을 낸다.
  - 시스템 프롬프트는 `developer` 역할로 보낸다 (새 모델은 `system` 대신 `developer`).
- 스트리밍: `stream: true` → `data: {"choices":[{"delta":{"content":"..."},"finish_reason":null}]}` 청크, 마지막 청크의 `finish_reason`이 `length`면 출력 한도로 잘린 것이다. `data: [DONE]`으로 끝난다.

## Google Gemini
- 용도: 위와 같음
- 공식 문서: https://ai.google.dev/gemini-api/docs
- 래퍼 위치: `src/adapters/geminiAdapter.ts`
- 엔드포인트: `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` (스트리밍은 별도 메서드. 구현 시 확인)
- 인증: `x-goog-api-key` 헤더로 보낸다. `?key=` 쿼리스트링을 쓰지 않는다 (URL은 기록·로그에 남는다)
- 옵션: `responseMimeType: "application/json"`
- 모델: `gemini-4-hydrogen`(기본, 가격 대비 성능), `gemini-4-carbon`(최고 성능), `gemini-3.5-flash-lite`(최저 비용). `gemini-2.5-*`는 지원 중단 (공식 문서: https://ai.google.dev/gemini-api/docs/models)
- 스트리밍: `POST .../models/{model}:streamGenerateContent?alt=sse`, JSON은 `generationConfig.responseMimeType: "application/json"`, 출력 한도는 `generationConfig.maxOutputTokens`
  - 시스템 프롬프트는 `systemInstruction: { parts: [{ text }] }`, 대화 역할은 `user` / `model`이다.
  - 청크마다 `candidates[0].content.parts[].text`가 온다. `thought: true` 파트는 생각 과정이라 응답 본문에서 뺀다. `finishReason: MAX_TOKENS`면 잘린 것이다. `[DONE]` 같은 끝 표시는 없다.
- 키 헤더: `x-goog-api-key` 헤더가 동작한다. 가짜 키를 헤더로 보내면 400 `API_KEY_INVALID`, 키 없이 보내면 403 `ACCESS_DENIED`가 와서 헤더 값을 읽는 것이 확인된다. CORS 사전 요청도 이 헤더를 허용한다. 공식 예시의 `?key=` 쿼리는 쓰지 않는다.
- 잘못된 키 응답: 401이 아니라 400 + `error.details[].reason: API_KEY_INVALID`다 (`geminiAdapter.ts`에서 키 오류로 분류)

## 브라우저 API
### File System Access API
- 용도: 로컬 폴더 연결, `wiki/` 읽기·시딩, 생성 파일 쓰기
- 래퍼 위치: `src/core/fsWriter.ts`, `src/core/wikiRagEngine.ts`
- 제약: Chromium 계열(Chrome, Edge 등)만 지원. Secure Context(HTTPS 또는 localhost) 필요. 사용자 제스처(클릭)에서만 `showDirectoryPicker` 호출 가능. 시스템 루트·민감 폴더는 `SecurityError`
- 폴백: JSZip 다운로드 (`src/lib/`의 래퍼)

### Web Crypto API
- 용도: "내 기기에 키 기억하기" 시 API 키 AES-GCM(256비트) 암호화
- 래퍼 위치: `src/core/apiKeyVault.ts`
- 방식: `crypto.subtle.generateKey`로 추출 불가(`extractable: false`) 키를 만들고 `CryptoKey`를 IndexedDB에 둔다. 암호화마다 `crypto.getRandomValues`로 12바이트 IV를 새로 만들어 IV와 암호문만 `localStorage`에 둔다 (`docs/architecture/data.md` "API 키 보관").
- 제약: Secure Context 필요. 같은 출처 스크립트의 복호화 요청은 막지 못한다 (ADR 0002).

## AWS (배포)
- 용도: 정적 번들 호스팅
- 구성: Route 53 → CloudFront(ACM 인증서, OAC, CSP 응답 헤더, SPA용 403/404 → `/index.html` 200) → S3(Private)
- 리전: `ap-northeast-2` (설계 기준)
- 배포: GitHub Actions `.github/workflows/deploy.yml` (main 푸시 시 빌드 → `s3 sync --delete` → `/index.html` 무효화)
- 인증: GitHub OIDC (ADR 0004). 워크플로에 `permissions: id-token: write`, `aws-actions/configure-aws-credentials`에 `role-to-assume` 지정. 장기 액세스 키(`AWS_ACCESS_KEY_ID` 등)는 만들지 않는다.
- IAM 역할: 신뢰 정책은 `token.actions.githubusercontent.com` + 이 저장소 `main` 브랜치(`sub` 조건)만 허용. 권한은 대상 버킷 객체 읽기·쓰기·삭제·목록과 대상 배포 무효화 생성만.
- GitHub에 둘 값 이름: `AWS_DEPLOY_ROLE_ARN`, `S3_BUCKET_NAME`, `CLOUDFRONT_DIST_ID` (Variables 또는 Secrets)
- 주의: 설계 예시 워크플로는 `npm ci`를 쓰지만 이 프로젝트는 pnpm을 쓴다. 구현 시 pnpm으로 작성한다.
