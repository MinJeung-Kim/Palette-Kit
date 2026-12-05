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
- 공급망 관리: 의존성을 최소로 유지하고, `pnpm-lock.yaml`을 커밋하고, `pnpm audit`을 정기적으로 실행하며, 버전 업데이트는 변경 내용을 확인한 뒤 반영한다. 외부 CDN 스크립트를 쓰지 않는다. GitHub Actions는 커밋 해시로 고정한다.
- Trusted Types를 강제하므로 DOM에 문자열 HTML을 넣는 코드·라이브러리를 쓰지 않는다. ESLint로 `no-eval`, `no-implied-eval`, `no-new-func`를 켜고, `dangerouslySetInnerHTML`·`innerHTML` 대입은 `no-restricted-syntax`로 막는다 (`eslint.config.js`).

## BYOK API 키 (`ApiKeyVault`)
- 사용자 AI API 키는 `src/core/apiKeyVault.ts`만 읽고 쓴다. 다른 모듈은 Vault를 통해 키를 받는다.
- 기본 저장소는 `sessionStorage`다 (새로고침 유지, 탭 종료 시 삭제).
- 사용자가 "내 기기에 키 기억하기"를 명시적으로 선택한 경우에만 Web Crypto API AES-GCM(256비트)으로 암호화해 `localStorage`에 저장한다. 암호화마다 새 12바이트 난수 IV를 쓰고, IV와 암호문만 저장한다.
- 암호화 키는 추출 불가(`extractable: false`)로 만들고 `CryptoKey` 객체를 IndexedDB에만 둔다. 암호화 키를 내보내거나(`exportKey`) `localStorage`·코드·로그에 두지 않는다. 평문 API 키를 `localStorage`, IndexedDB, 쿠키에 저장하지 않는다.
- 위 키 저장 방식은 API 키에만 적용하는 예외다 (`wiki/decisions/0002-api-key-browser-storage.md`). 다른 값에 넓히지 않는다. 그 밖의 브라우저 저장 예외(화면 설정)는 `privacy.md`를 따른다.
- [키 즉시 삭제]는 키가 저장돼 있는 동안 상단 바에 늘 보인다. 누르면 모든 저장 위치(`sessionStorage`, `localStorage` 암호문, IndexedDB 암호화 키, 메모리)를 함께 지운다.
- 암호화는 디스크·백업에 평문 키가 남는 것을 막을 뿐, 같은 출처 스크립트(XSS)의 복호화 요청은 막지 못한다. 그래서 아래 CSP·`innerHTML` 금지·실행형 프리뷰 격리 규칙이 함께 필요하다.
- 키를 `console`, 에러 메시지, 토스트, URL, Zustand 스토어, Storybook·테스트 픽스처에 넣지 않는다. 화면에는 마스킹해 표시한다 (예: `sk-...abcd`). 저장 후 키 입력란은 비운다.
- 키 설정 화면에서 "이 앱 전용 키를 만들고 공급사 콘솔에서 사용 한도를 걸어 두라"고 안내한다. 유출 시 피해를 줄이기 위해서다.
- 키는 사용자가 선택한 공급사의 공식 엔드포인트로만 전송한다. 다른 도메인으로 보내는 코드를 만들지 않는다.
- Anthropic의 `anthropic-dangerous-direct-browser-access` 헤더는 `claudeAdapter.ts`에서만 붙인다.

## AI 응답 처리
- AI 응답은 신뢰하지 않는 입력으로 다룬다. 안전 JSON 추출 → zod 검증을 통과한 값만 사용한다.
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

## 배포 (AWS)
- S3 버킷은 퍼블릭 액세스를 차단하고 CloudFront OAC로만 접근하게 한다.
- CloudFront 응답 헤더에 `docs/architecture/infrastructure.md`의 CSP를 그대로 적용한다. 핵심: `script-src 'self'`(인라인·`eval`·외부 스크립트 금지), `connect-src`는 `'self'`와 AI 공급사 엔드포인트(`https://api.anthropic.com`, `https://api.openai.com`, `https://generativelanguage.googleapis.com`)만, `require-trusted-types-for 'script'`. 새 외부 도메인이나 `'unsafe-inline'`·`'unsafe-eval'`을 추가하려면 확인을 요청한다.
- 보안 응답 헤더(`Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Permissions-Policy`)를 함께 적용한다.
- Web Crypto API는 Secure Context(HTTPS)에서만 동작하므로 HTTP 배포를 만들지 않는다.
- 배포는 GitHub OIDC로 배포 전용 IAM 역할을 위임받아 한다. 장기 AWS 액세스 키를 만들지 않는다. 역할 신뢰 조건은 이 저장소의 `main` 브랜치로 제한하고, 권한은 대상 버킷과 CloudFront 무효화로 최소화한다 (ADR 0004).
- 워크플로 파일·로그에 배포 설정 값을 출력하지 않는다.
- 웹 폰트는 앱 번들에 넣어 같은 출처에서 제공한다. 외부 폰트 CDN을 쓰지 않으므로 CSP에 폰트 도메인을 추가하지 않는다.
