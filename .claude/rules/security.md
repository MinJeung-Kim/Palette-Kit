# 보안 규칙

개인정보·사용자 데이터 관련 규칙은 `privacy.md`를 따른다.
PaletteKit은 웹(SPA) + API 서버(NestJS) + AI 서버(FastAPI)로 이루어진다 (#50, ADR 0011). 방어는 브라우저 코드·CSP, API 서버(인증·키 보관·SSRF), AI 서버(내부 인증·출력 검증) 세 곳에서 한다.
전환 중: 브라우저 BYOK 코드(`apps/web`의 `adapters/`·`core/apiKeyVault.ts`)는 서버 경유 AI(S4)가 들어올 때까지 남아 있다. 그동안 그 코드는 이전 규칙(브라우저 키는 `apiKeyVault`만 다룬다, 공급사 공식 엔드포인트로만 전송)을 지키고, 새 기능은 서버 기준으로 만든다.

## 공통
- `.env*`, 키, 토큰, 비밀번호, 개인키(`*.pem`)를 코드·로그·커밋에 포함하지 않는다.
- 환경 변수는 각 앱의 `.env.example`에 이름만 문서화한다.
- 브라우저에 노출되는 변수(`VITE_*`)에 비밀 값을 넣지 않는다. 번들에 포함되는 값은 모두 공개 값으로 간주한다.
- `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`은 사용하지 않는다. 불가피하면 sanitize 후 사유를 남긴다.
- 사용자 입력(이메일, 비밀번호, 공급사 주소, 모델 ID, 채팅 메시지, 요청 사항)은 서버에서 zod·pydantic으로 다시 검증한다. 브라우저 검증만 믿지 않는다.
- 외부 링크에는 `rel="noopener noreferrer"`를 붙인다.
- 의존성 추가 시 유지보수 상태와 취약점을 확인한다. 공급망 관리: 의존성을 최소로 유지하고, `pnpm-lock.yaml`·`uv.lock`을 커밋하고, `pnpm audit`을 정기적으로 실행하며, 버전 업데이트는 변경 내용을 확인한 뒤 반영한다. 외부 CDN 스크립트를 쓰지 않는다. GitHub Actions는 커밋 해시로 고정한다.
- Trusted Types를 강제하므로 DOM에 문자열 HTML을 넣는 코드·라이브러리를 쓰지 않는다. ESLint로 `no-eval`, `no-implied-eval`, `no-new-func`를 켜고, `dangerouslySetInnerHTML`·`innerHTML` 대입은 `no-restricted-syntax`로 막는다.

## 인증 (AuthBase, `rules/backend.md`)
- 비밀번호는 bcrypt(cost 12 이상, 해시마다 고유 솔트)로만 저장한다. 12자 이상·UTF-8 72바이트 이하만 받는다.
- 비밀번호가 담긴 요청(가입·로그인·비밀번호 변경·탈퇴)은 HTTPS 위에서 전송 암호화 봉투(RSA-OAEP + AES-256-GCM, 일회용 challenge, `purpose`를 AAD로)로만 받는다. 평문 우회 경로를 만들지 않는다. 운영에서는 HTTPS가 아닌 요청을 거부한다.
- 로그인 실패는 계정이 없을 때와 비밀번호가 틀렸을 때 같은 응답·비슷한 시간(더미 해시 검증)을 준다. 로그인·가입은 요청 수를 제한한다.
- 액세스 토큰은 JWT 15분이고 웹 메모리에만 둔다 (`localStorage`·`sessionStorage`·쿠키에 넣지 않는다). `Authorization` 헤더로만 보낸다.
- 리프레시 토큰은 256비트 난수, httpOnly·Secure·SameSite=Strict·`Path=/api/auth` 쿠키다. DB에는 SHA-256 해시만 둔다. 쓸 때마다 교체하고, 이미 폐기된 토큰이 오면 그 회원의 모든 리프레시 토큰을 폐기한다. 비밀번호 변경·탈퇴 때도 모두 폐기한다.
- JWT 서명 비밀은 운영에서 32자 이상 필수다. 코드·커밋에 넣지 않는다.
- 사용자 정보·연결 응답에는 해시·토큰·키 원문을 넣지 않는다 (`toPublicUser`, `toConnectionSummary`).
- 다른 회원의 데이터에 대한 요청은 존재 여부를 알리지 않고 `404`로 답한다.

## AI 키 서버 보관
- 회원의 AI 키는 API 서버의 `core/key-cipher.ts`만 암호화·복호화한다. AES-256-GCM, 암호화마다 새 12바이트 IV, 인증 태그와 마스터 키 버전을 함께 저장한다.
- 마스터 키는 환경 변수(운영은 시크릿 관리 서비스)에만 둔다. DB·코드·로그에 두지 않는다.
- 키 원문은 브라우저로 다시 보내지 않는다. 화면에는 마스킹 값(`keyHint`)만 보낸다. 키는 바꾸기·삭제만 된다.
- 키 원문은 AI 서버 요청 본문에만 넣고, API·AI 서버 어느 쪽도 로그·에러 메시지·응답·감사 로그에 넣지 않는다.
- 연결 화면에서 "이 앱 전용 키를 만들고 공급사 콘솔에서 사용 한도를 걸어 두라"고 안내한다.
- 브라우저는 AI 공급사를 직접 부르지 않는다 (전환 중 예외는 위 머리말).

## 나가는 요청 (SSRF 방어)
- 회원이 넣은 주소(OpenAI 호환 `baseUrl`)로 서버가 요청할 때는 API 서버 `core/outbound.ts`, AI 서버의 같은 규칙만 거친다.
- https만 허용한다. DNS로 푼 IP가 사설·루프백·링크 로컬(클라우드 메타데이터 169.254.169.254 포함)·CGNAT·멀티캐스트·IPv6 내부 대역이면 거부한다.
- 검사한 IP로만 연결한다(DNS 재바인딩 방지). 리다이렉트를 따르지 않는다. 응답 크기·시간 상한을 둔다.
- 알려진 공급사(Claude·OpenAI·Gemini)는 코드에 적힌 공식 엔드포인트만 쓴다. 회원 입력으로 바꾸지 않는다.

## 서버 간 내부 호출
- AI 서버의 `/internal/*`는 `X-Internal-Token`(환경 변수 공유 비밀)이 맞을 때만 처리한다. 외부에 노출하지 않는다.
- API 서버만 AI 서버를 부른다. 웹에서 AI 서버로 직접 가는 경로를 만들지 않는다.

## AI 응답 처리
- AI 응답은 신뢰하지 않는 입력으로 다룬다. AI 서버가 안전 JSON 추출 → pydantic 검증을 하고, API 서버(생성 파일 경로·import)와 웹(zod)이 다시 확인한 값만 사용한다.
- AI가 준 색상 값은 HEX 형식(예: `^#[0-9a-fA-F]{6}$`)으로 검증한 뒤에만 CSS 변수에 주입한다 (CSS 주입 방지).
- AI가 생성한 코드와 작업 공간 코드는 앱 출처에서 실행·렌더링하지 않는다 (앱 DOM 주입, `eval`, 동적 `import` 금지). 실행은 아래 "실행형 프리뷰"의 샌드박스에서만 한다.
- `rationale` 등 AI 텍스트는 React 텍스트 노드로만 렌더링한다.
- AI가 준 레퍼런스 링크(`references[].url`)는 `https`이고 호스트가 이번 요청의 `<design_wiki>`에 등장한 URL의 호스트일 때만 표시한다. 링크는 `target="_blank" rel="noopener noreferrer"`로만 연다.
- AI가 준 참고 배색(`sources[].file`)은 이번 요청의 `<design_wiki>`에 들어간 파일명일 때만 표시한다.

## 실행형 프리뷰 (ADR 0010)
- 실행용 페이지(`runner.html`)는 `sandbox="allow-scripts"` iframe으로만 연다. `allow-same-origin`·`allow-top-navigation*`·`allow-popups*`·`allow-modals`·`allow-forms`를 주지 않는다. opaque origin이어야 실행 코드가 API 키 저장소·앱 DOM에 닿지 못한다.
- 앱은 사용자 HTML을 파싱하거나 자기 DOM에 넣지 않는다. 작업 공간 파일을 `postMessage`로 실행용 페이지에만 넘기고, 실행용 페이지가 `core/runDocument`로 문서를 만들어 안쪽 iframe `srcdoc`에 넣는다. `srcdoc` 대입은 `src/runner/`에서만 한다 (ESLint로 강제).
- 실행용 페이지에서 오는 메시지는 신뢰하지 않는 입력이다. `event.source`가 그 iframe의 `contentWindow`인지 확인하고, zod로 검증한 뒤 텍스트로만 표시한다. 출처(`"null"`)로 판단하지 않는다.
- 콘솔 입력줄의 코드는 `pk:eval`로 실행용 샌드박스에만 보내고, 안쪽 문서에서 인라인 `<script>`로 실행한다. 앱 출처에서 실행하지 않고, 실행용 경로 CSP에 `'unsafe-eval'`을 더하지 않는다.
- 실행용 페이지 코드(`src/runner/`)는 자기 완결 모듈인 `core/runDocument`·`core/runProtocol`만 import하고(ESLint로 강제), 키·대화·프롬프트를 받지 않는다.
- 실행용 경로에는 앱과 다른 CSP를 건다 (`docs/architecture/infrastructure.md`): `connect-src 'none'`, 외부 이미지·폰트 금지, 인라인·`data:`는 이 경로에서만 허용한다. 앱 CSP에는 `'unsafe-inline'`·`'unsafe-eval'`을 더하지 않는다.

## 프리뷰 새 탭
- 프리뷰 새 탭의 `BroadcastChannel` 메시지는 신뢰하지 않는 입력이다. 스키마로 검증한 값만 쓰고, 그 밖의 필드는 무시한다.
- 새 탭으로 넘기는 값은 실행 요청(실행할 HTML 경로와 작업 공간 파일)뿐이다. 주소·브라우저 저장소에는 넣지 않는다. 키·키워드·프롬프트·대화를 넘기지 않는다.
- 새 탭은 받은 실행 요청을 자기 실행용 iframe에만 넘긴다 (위 "실행형 프리뷰").

## 생성 파일 (ZIP)
- 앱은 사용자 기기의 파일·폴더를 읽거나 쓰지 않는다. 생성 결과는 ZIP으로 내려받게만 한다 (#35).
- AI가 준 `files[].path`는 ZIP에 넣기 전에 검증한다: 상대 경로만 허용, `..`·절대 경로·드라이브 문자·빈 세그먼트 거부, 허용된 출력 루트(`src/` 등) 밖 경로 거부.
- ZIP의 `setup.sh`/`setup.bat`은 정적 템플릿으로만 만든다. AI 출력을 스크립트에 넣지 않는다.

## 배포
- 배포 방식은 기능 구현 후 정한다 (`docs/architecture/infrastructure.md`). 정할 때 아래를 지킨다.
- 웹 응답 헤더에 `docs/architecture/infrastructure.md`의 CSP를 그대로 적용한다. 핵심: `script-src 'self'`(인라인·`eval`·외부 스크립트 금지), `connect-src 'self'`(같은 출처 `/api`만), `require-trusted-types-for 'script'`. 새 외부 도메인이나 `'unsafe-inline'`·`'unsafe-eval'`을 추가하려면 확인을 요청한다. 실행용 경로만 별도 CSP를 쓴다.
- 보안 응답 헤더(`Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Permissions-Policy`)를 함께 적용한다. API는 `helmet`을 쓴다.
- HTTPS만 운영한다 (Web Crypto·Secure 쿠키는 Secure Context에서만 동작).
- 클라우드 인증은 장기 액세스 키 대신 OIDC 위임을 쓰고 권한을 최소화한다 (ADR 0004의 원칙).
- 웹과 API는 같은 출처로 둔다. AI 서버와 DB는 외부에 열지 않는다.
- 워크플로 파일·로그에 배포 설정 값·시크릿을 출력하지 않는다.
- 웹 폰트는 앱 번들에 넣어 같은 출처에서 제공한다.
