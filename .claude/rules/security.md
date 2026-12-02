# 보안 규칙

개인정보·사용자 로컬 데이터 관련 규칙은 `privacy.md`를 따른다.
PaletteKit은 서버가 없으므로 모든 방어는 브라우저 코드와 배포 설정(CloudFront CSP)에서 이뤄진다.

## 공통
- `.env*`, 키, 토큰, 비밀번호를 코드·로그·커밋에 포함하지 않는다.
- 환경 변수는 `.env.example`에 키 이름만 문서화한다.
- 브라우저에 노출되는 변수(`VITE_*`)에 비밀 값을 넣지 않는다. 번들에 포함되는 값은 모두 공개 값으로 간주한다.
- `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`은 사용하지 않는다. 불가피하면 sanitize 후 사유를 남긴다.
- 사용자 입력(기준 HEX, 키워드, 커스텀 프롬프트)은 사용 전에 검증한다.
- 외부 링크에는 `rel="noopener noreferrer"`를 붙인다.
- 의존성 추가 시 유지보수 상태와 취약점을 확인한다. 번들에 포함되는 모든 의존성은 사용자 API 키에 접근할 수 있다는 점을 고려한다.

## BYOK API 키 (`ApiKeyVault`)
- 사용자 AI API 키는 `src/core/apiKeyVault.ts`만 읽고 쓴다. 다른 모듈은 Vault를 통해 키를 받는다.
- 기본 저장소는 `sessionStorage`다 (새로고침 유지, 탭 종료 시 삭제).
- 사용자가 "이 브라우저에 키 기억하기"를 명시적으로 선택한 경우에만 Web Crypto API AES-GCM으로 암호화해 `localStorage`에 저장한다. 평문 키를 `localStorage`, IndexedDB, 쿠키에 저장하지 않는다.
- 위 두 경우가 브라우저 저장소 금지 원칙의 유일한 예외다 (`wiki/decisions/0002-api-key-browser-storage.md`). 다른 값에 이 예외를 넓히지 않는다.
- 키 즉시 삭제 기능은 모든 저장 위치(`sessionStorage`, `localStorage`, 암호화 키, 메모리)를 함께 지운다.
- 키를 `console`, 에러 메시지, 토스트, URL, Zustand 스토어, Storybook·테스트 픽스처에 넣지 않는다. 화면에는 마스킹해 표시한다 (예: `sk-...abcd`).
- 키는 사용자가 선택한 공급사의 공식 엔드포인트로만 전송한다. 다른 도메인으로 보내는 코드를 만들지 않는다.
- Anthropic의 `anthropic-dangerous-direct-browser-access` 헤더는 `claudeAdapter.ts`에서만 붙인다.

## AI 응답 처리
- AI 응답은 신뢰하지 않는 입력으로 다룬다. 안전 JSON 추출 → zod 검증을 통과한 값만 사용한다.
- AI가 준 색상 값은 HEX 형식(예: `^#[0-9a-fA-F]{6}$`)으로 검증한 뒤에만 CSS 변수에 주입한다 (CSS 주입 방지).
- AI가 생성한 코드는 Studio 안에서 실행·렌더링하지 않는다 (`iframe srcdoc`, `eval`, 동적 `import` 금지). 파일로 쓰거나 코드 뷰어에 텍스트로만 표시한다.
- `rationale` 등 AI 텍스트는 React 텍스트 노드로만 렌더링한다.

## 로컬 파일 쓰기
- AI가 준 `files[].path`는 쓰기 전에 검증한다: 상대 경로만 허용, `..`·절대 경로·드라이브 문자·빈 세그먼트 거부, 허용된 출력 루트(`src/` 등) 밖 경로 거부.
- 사용자 `wiki/` 문서를 AI 응답으로 덮어쓰지 않는다. `wiki/` 쓰기는 최초 시딩(파일이 없을 때)에만 한다.
- 기존 파일 덮어쓰기는 사용자 확인 후에만 한다.
- ZIP 폴백의 `setup.sh`/`setup.bat`은 정적 템플릿으로만 만든다. AI 출력을 스크립트에 넣지 않는다.

## 배포 (AWS)
- S3 버킷은 퍼블릭 액세스를 차단하고 CloudFront OAC로만 접근하게 한다.
- CloudFront 응답 헤더에 CSP를 적용한다. `connect-src`는 `'self'`와 AI 공급사 엔드포인트(`https://api.anthropic.com`, `https://api.openai.com`, `https://generativelanguage.googleapis.com`)만 허용한다. 새 외부 도메인을 추가하려면 확인을 요청한다.
- File System Access API와 Web Crypto API는 Secure Context(HTTPS)에서만 동작하므로 HTTP 배포를 만들지 않는다.
- AWS 자격 증명은 GitHub Actions Secrets로만 주입한다. 워크플로 파일·로그에 값을 출력하지 않는다.
