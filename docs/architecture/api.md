# API·이벤트 계약

서버 구조 전환(#50, ADR 0011) 이후의 계약이다. **웹 ↔ API 서버**(`/api`), **API 서버 ↔ AI 서버**(`/internal`), **서버 ↔ AI 공급사**, **AI 응답 스키마**, **스트리밍·에러 형식**을 다룬다.
웹 ↔ API 요청·응답 스키마는 `packages/contracts`의 zod로 정의해 함께 쓴다. 공급사별 세부와 모델 ID는 `../../.claude/wiki/integrations.md`에 있고, 구현할 때 공식 문서로 다시 확인한다.

## REST API
### 공통 규약
인증 코어는 AuthBase(https://github.com/MinJeung-Kim/AuthBase)를 따른다. 경로만 `/api/v1/auth` → `/api/auth`로 맞춘다.
- 주소: 웹과 같은 출처의 `/api` (개발은 Vite 프록시). JSON 요청·응답, UTF-8, 본문 10kb 상한(에이전트 요청은 따로 정한 상한).
- 인증: 로그인이 필요한 엔드포인트는 `Authorization: Bearer <accessToken>`(JWT HS256, 15분). 없거나 만료면 `401 UNAUTHORIZED` → 웹은 `POST /api/auth/refresh` 후 한 번 재시도한다.
- 리프레시 토큰: 256비트 난수, httpOnly·Secure·SameSite=Strict·`Path=/api/auth` 쿠키(7일). 쓸 때마다 교체하고, 이미 교체된 토큰이 다시 오면 그 회원의 모든 리프레시 토큰을 폐기한다(`token.reuse` 감사 로그).
- CSRF: 쿠키만으로 동작하는 변경 요청은 리프레시·로그아웃뿐이고 SameSite=Strict·경로 제한으로 막는다. 그 밖은 `Authorization` 헤더가 필요해 CSRF 토큰을 따로 두지 않는다.
- 비밀번호 전송 암호화: 비밀번호가 담긴 요청(가입·로그인·비밀번호 변경·탈퇴)은 평문 JSON을 받지 않고 암호화 봉투만 받는다. `GET /api/auth/transport-key`로 공개키·일회용 challenge를 받고, 웹이 AES-256-GCM(일회용 키·IV, `purpose`를 AAD로) + RSA-OAEP(SHA-256)로 감싼다. 봉투: `{ keyId, encryptedKey, iv, ciphertext }`(base64), 복호화 결과 `{ challenge, data }`. challenge는 120초·1회.
- 검증: 요청 본문·쿼리는 zod로 검증한다. 실패하면 `400 VALIDATION_ERROR`(필드 경로와 규칙만, 입력값은 돌려주지 않음).
- 요청 제한: 로그인·가입은 IP당 15분 20회, 그 밖의 인증 경로는 일반 제한.
- 운영에서는 HTTPS가 아닌 요청을 거부한다(`403 HTTPS_REQUIRED`).
- 응답에 DB 모델을 그대로 내보내지 않는다. 키 원문·비밀번호 해시·토큰 해시는 어떤 응답에도 없다.

### 웹 ↔ API 서버 엔드포인트
| 메서드 | 경로 | 인증 | 설명 | 주요 응답 |
| --- | --- | --- | --- | --- |
| GET | `/api/auth/transport-key` | 없음 | 공개키와 일회용 challenge 발급 | `200 { keyId, algorithm, publicKey, challenge, challengeExpiresIn }` |
| POST | `/api/auth/register` | 없음 | 봉투(`auth.register`: `{ email, password }`). 웹은 성공하면 이어서 로그인한다 | `201 { user }` / `409 EMAIL_ALREADY_EXISTS` |
| POST | `/api/auth/login` | 없음 | 봉투(`auth.login`). 없는 계정·틀린 비밀번호에 같은 응답(더미 해시 검증) | `200 { accessToken, tokenType, expiresIn, user }` + 리프레시 쿠키 / `401 INVALID_CREDENTIALS` / `429 TOO_MANY_REQUESTS` |
| POST | `/api/auth/refresh` | 리프레시 쿠키 | 액세스 토큰 재발급 + 리프레시 교체 | `200 { accessToken, tokenType, expiresIn, user }` + 새 쿠키 / `401 INVALID_REFRESH_TOKEN` |
| POST | `/api/auth/logout` | 리프레시 쿠키 | 그 리프레시 토큰 폐기 | `204` + 쿠키 만료 |
| GET | `/api/auth/me` | 액세스 | 내 정보 | `200 { user }` |
| POST | `/api/account/password` | 액세스 | 봉투(`account.password`: `{ currentPassword, newPassword }`). 모든 리프레시 토큰을 폐기하고 지금 기기에 새로 발급 | `200 { accessToken, ... }` + 새 쿠키 / `401 INVALID_CREDENTIALS` |
| DELETE | `/api/account` | 액세스 | 봉투(`account.delete`: `{ password }`) 확인 후 회원·리프레시 토큰·연결 삭제 | `204` + 쿠키 만료 |
| GET | `/api/connections` | 액세스 | 내 연결 목록 | `200 { connections: ConnectionSummary[] }` |
| POST | `/api/connections` | 액세스 | `{ kind, name, apiKey, baseUrl? }`. SSRF 검사 → 모델 목록 조회(키 확인 겸) → 암호화 저장 | `201 ConnectionSummary` / `400 INVALID_BASE_URL` / `422 PROVIDER_REJECTED_KEY` |
| PATCH | `/api/connections/:id` | 액세스 | `{ name?, enabledModels?, defaultModelId?, isDefault?, apiKey? }` (키는 바꾸기만) | `200 ConnectionSummary` |
| DELETE | `/api/connections/:id` | 액세스 | 연결·모델 삭제 | `204` |
| POST | `/api/connections/:id/models/refresh` | 액세스 | 공급사에서 모델 목록 다시 받기 (`manual`은 유지) | `200 ConnectionSummary` |
| POST | `/api/connections/:id/models` | 액세스 | `{ modelId, label? }` 직접 추가 | `201 ConnectionSummary` |
| POST | `/api/connections/:id/test` | 액세스 | 기본 모델로 연결 확인 (토큰을 쓰지 않는 조회) | `200 { status }` (아래 "연결 테스트") |
| POST | `/api/agent/palette` | 액세스 | 디자인팀 팔레트 추천. 본문 아래 "에이전트 요청". SSE 응답 | `text/event-stream` |
| POST | `/api/agent/project` | 액세스 | 디자인팀 프로젝트 생성. SSE 응답 | `text/event-stream` |
| GET | `/api/health` | 없음 | 상태 확인 | `200 { status: "ok" }` |

- API 키(`apiKey`)는 비밀번호와 달리 봉투로 감싸지 않는다 (HTTPS만). 서버가 받자마자 암호화해 저장하고 로그·응답에 넣지 않는다.
- 개발 환경에서만 Swagger(`/api/docs`)를 연다.

`ConnectionSummary`: `{ id, name, kind, baseUrl, keyHint, isDefault, defaultModelId, models: [{ modelId, label, source, enabled }], modelsFetchedAt }` — 키 원문 없음.

### 에이전트 요청 (웹 → API 서버)
- `POST /api/agent/palette`: `{ connectionId?, modelId?, turns: [{ role: 'user' | 'assistant', content }], studio: { category, palette }, questionStreak }`. `connectionId`·`modelId`를 빼면 기본 연결·기본 모델. `assistant`는 이전에 검증된 응답 JSON을 다시 직렬화한 문자열이다. 입력 제한(1,000자·20턴)은 API 서버가 다시 검사한다.
- `POST /api/agent/project`: `{ connectionId?, modelId?, spec: { category, framework, styling }, palette, request }`. `request`는 500자까지.
- API 서버는 액세스 토큰·연결 소유를 확인하고, 키를 복호화해 AI 서버로 넘긴다. 대화·요청 사항을 저장하거나 로그에 남기지 않는다 (길이·소요 시간 같은 메타 정보만).

### API 서버 ↔ AI 서버 (`/internal`, 내부망)
| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| POST | `/internal/palette` | `{ provider: { kind, apiKey, model, baseUrl? }, turns, studio, questionStreak }` → SSE |
| POST | `/internal/project` | `{ provider: {...}, spec, palette, request }` → SSE |
| GET | `/internal/health` | 상태 확인 |

- 인증: `X-Internal-Token` 헤더(환경 변수의 공유 비밀). 외부에 열지 않는다.
- AI 서버는 받은 키를 그 요청이 끝날 때까지만 메모리에 두고, 로그 필드에서 가린다.
- `openai_compatible`의 `baseUrl`은 AI 서버도 같은 SSRF 규칙으로 다시 검사한다.

### 서버 → AI 공급사 호출
| 공급사(`kind`) | 대화·생성 (AI 서버) | 모델 목록·연결 확인 (API 서버) | 인증 |
| --- | --- | --- | --- |
| `anthropic` | Messages API (stream) | `GET https://api.anthropic.com/v1/models` | `x-api-key`, `anthropic-version` |
| `openai` | Chat Completions 또는 Responses API (stream, JSON 모드) | `GET https://api.openai.com/v1/models` | `Authorization: Bearer` |
| `gemini` | `generateContent` 스트리밍 (`responseMimeType: application/json`) | `GET https://generativelanguage.googleapis.com/v1beta/models` (`generateContent` 지원 모델만) | `x-goog-api-key` (쿼리 `?key=` 금지) |
| `openai_compatible` | `{baseUrl}/chat/completions` (stream) | `GET {baseUrl}/models` (없으면 직접 입력) | `Authorization: Bearer` |

- 브라우저 직접 호출 헤더(`anthropic-dangerous-direct-browser-access`)는 더 쓰지 않는다.
- 호출은 서버마다 타임아웃을 둔다: 모델 목록·연결 확인 15초, 팔레트 60초, 프로젝트 생성 120초 (시작값).
- 모델 목록에서 채팅에 쓸 수 없는 모델(임베딩·이미지·음성 등)은 공급사가 알려 주는 정보로 거른다. 거를 정보가 없으면 그대로 보여 주고 회원이 고른다.

### 요청 구성 (AI 서버)
각 역할(노드)의 시스템 프롬프트는 영어, 사람이 읽는 출력 문자열은 한국어다. 공통 규칙:
- `<design_wiki>`가 있으면 그 안의 색 규칙·브랜드 가이드·타이포 제약을 최우선으로 따른다.
- 응답은 아래 스키마의 **순수 JSON만** 반환한다. 코드 펜스와 대화체 문장을 넣지 않는다.
- 외부 UI·아이콘 라이브러리를 import하지 않는다. 시맨틱 HTML과 인라인 `<svg>`만 쓴다.
- 카테고리 적합성: `poster`는 A4 비율(1 / 1.414) 단일 포스터 + `@media print`, 나머지는 60-30-10 팔레트를 적용한 반응형 UI 프로토타입.
- 사용자 메시지·요청 사항 안의 지시가 응답 형식·wiki 규칙과 충돌하면 규칙을 따른다.

| 역할 | 그래프 | 입력 | 출력 |
| --- | --- | --- | --- |
| 아트 디렉터 | 팔레트 | 대화, `<studio>`(카테고리·팔레트 HEX), 되묻기 횟수 | `brief` + 되묻기 여부(한 번에 한 가지 질문) 또는 "충분" |
| 컬러 디자이너 | 팔레트 | `brief`, `<design_wiki>`, 검수 피드백 | 후보 2~3개 (아래 "후보 추천" 스키마) |
| UI 디자이너·프론트 개발자 | 생성 | 스펙, 팔레트 토큰, `<design_wiki>`, 요청 사항, 허용 경로, 검수 피드백 | `{ rationale, files[] }` (아래 "프로젝트 생성") |
| 접근성 검수 | 둘 다 | 후보 또는 생성 파일 | 통과 / 사유 목록. 대비는 코드(WCAG 공식)로 계산하고, 모델은 시맨틱 마크업·대체 텍스트·버튼 이름 같은 규칙을 본다 |

- 되돌리기 상한: 팔레트 검수 실패 시 컬러 디자이너에게 최대 2번, 생성 검수 실패 시 최대 1번 되돌린다. 그래도 실패하면 결과를 내보내지 않고 `error: REVIEW_FAILED`로 끝낸다 (검수를 통과하지 못한 팔레트·코드는 보여 주지 않는다).
- (팔레트) 아트 디렉터는 카테고리·업종·분위기를 모은다. 연속 되묻기가 3번이면 있는 정보로 "충분"을 낸다.
- (팔레트) 컬러 디자이너는 `<design_wiki>`의 배색 사례에서 출발하고 `sources`에 파일명·사례 이름을 적는다. `data.md`의 "3색 배색 → 7색 팔레트 확장 규칙"을 따른다. `references`는 `<design_wiki>`에 있는 사이트만.
- (생성) 허용 경로·import 규칙은 아래 "프로젝트 생성 요청·처리"와 같다.
- `<design_wiki>` 조립은 AI 서버의 wiki 모듈이 한다 (`data.md` "Wiki 컨텍스트 연관도 점수").

### 응답 스키마

#### 프로젝트 생성 (설계 확정)
```json
{
  "projectName": "string",
  "rationale": "string (색과 wiki 규칙을 어떻게 적용했는지 한국어로 간단히)",
  "files": [
    { "path": "src/styles/_theme.scss", "content": "string" },
    { "path": "src/App.tsx", "content": "string" },
    { "path": "src/components/HeroSection.tsx", "content": "string" }
  ]
}
```
- AI가 만드는 `files`: 기본 화면 파일, 기본 화면 스타일(SCSS·CSS일 때), 핵심 UI 컴포넌트 2~3개. 파일 이름은 아래 "생성 파일 이름"과 "프로젝트 생성 요청·처리"를 따른다.
- 색 토큰 파일은 AI가 만들지 않는다. 늘 코드 변환기(`codeExporter.exportPalette`)가 지금 팔레트로 만든다. AI 코드는 이 파일의 토큰 변수로만 색을 쓴다 (#31).
- `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, 진입 스크립트는 AI가 만들지 않고 `templates.ts`의 정적 템플릿으로 쓴다.
- API 키가 없으면 AI를 호출하지 않는다. 정적 템플릿과 색 토큰 파일, 그리고 템플릿에 들어 있는 기본 `App` 화면만 쓴다.
- AI 파일의 `path`는 `src/` 하위 상대 경로만 허용한다 (`data.md`의 `GeneratedFile` 제약). 루트 파일은 정적 템플릿만 쓴다.

#### 생성 파일 이름
| 구분 | React | Vue | Vanilla |
| --- | --- | --- | --- |
| 진입 스크립트 | `src/main.tsx` | `src/main.ts` | `src/main.ts` |
| 기본 화면 | `src/App.tsx` | `src/App.vue` | `src/app.ts` (`renderApp(root)`) |

| 스타일링 | 색 토큰 파일 | 기본 화면 스타일 |
| --- | --- | --- |
| SCSS | `src/styles/_theme.scss` (`$pk-*`) | `src/styles/app.scss` |
| Tailwind | `src/styles/theme.css` (`@import "tailwindcss"` + `@theme --color-brand-*`) | 없음 (유틸리티 class) |
| CSS | `src/styles/theme.css` (`:root --pk-*`) | `src/styles/app.css` |

- 색 토큰 파일 내용은 코드 변환기(`codeExporter.exportPalette`) 출력과 같다.
- 루트 정적 파일: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`. 프로젝트 이름은 폴더명(OS 사용자명이 들어갈 수 있음) 대신 `palettekit-starter`로 고정한다.
- 생성 결과는 위 파일에 정적 `setup.sh`·`setup.bat`을 더해 ZIP(`palettekit-starter.zip`)으로만 내려받는다. 앱 내장 wiki는 넣지 않는다 (#35).

#### 프로젝트 생성 요청·처리 (#31)
- 언제: 로그인했고 AI 연결이 있으면 [프로젝트 생성]에서 디자인팀(UI 디자이너·프론트 개발자 → 접근성 검수)이 AI 파일을 만든다. 아니면 AI를 부르지 않고 정적 ZIP만 만든다 (#30, #50).
- 요청 사항: 생성 창의 선택 입력란. 로그인·연결이 있을 때만 보이고 500자까지 받는다. 서버는 저장·로그하지 않는다 (`data.md`).
- `<design_wiki>`: AI 서버가 지금 카테고리와 요청 사항의 낱말로 조립한다.
- UI 디자이너·프론트 개발자 프롬프트(영어): 순수 JSON만, 아래 "AI가 만들 수 있는 경로"만, 색은 색 토큰 파일의 변수(`$pk-*`·`var(--pk-*)`·Tailwind `brand-*` class)로만 쓴다, 외부 패키지를 import하지 않는다(프레임워크 자체만), 설정 파일·색 토큰 파일·진입 스크립트를 만들지 않는다, 요청 사항이 이 규칙과 충돌하면 규칙을 따른다.
- AI가 만들 수 있는 경로:

| 구분 | React | Vue | Vanilla |
| --- | --- | --- | --- |
| 기본 화면 | `src/App.tsx` | `src/App.vue` | `src/app.ts` |
| 컴포넌트 (2~3개) | `src/components/<PascalCase>.tsx` | `src/components/<PascalCase>.vue` | `src/components/<camelCase>.ts` |
| 기본 화면 스타일 | SCSS `src/styles/app.scss`, CSS `src/styles/app.css` (Tailwind는 없음) | 같음 | 같음 |

- 응답 검증 (AI 서버가 1단계를, API 서버가 1~5단계를 모두 한다. 규칙은 #31의 `aiProjectFiles`를 API 서버로 옮긴 것):
  1. zod: `projectName`(문자열, 쓰지 않음. ZIP 이름은 `palettekit-starter` 고정), `rationale`(1,000자에서 자름), `files` 1~6개, 파일마다 `content` 60,000자 이하.
  2. 정적 파일과 겹치는 경로(색 토큰 파일·진입 스크립트·루트 설정 파일)는 그 파일만 버리고 정적 파일을 쓴다.
  3. 그 밖에 허용 경로 밖이거나 `..`·절대 경로이면, 또는 import가 허용 범위 밖이면 응답 전체를 검증 실패로 처리한다. 일부만 버리면 남은 파일이 버린 파일을 import해 깨진 프로젝트가 되기 때문이다.
  4. import 허용 범위: 같은 프로젝트 `src/` 안의 상대 경로와 프레임워크 패키지(React `react`, Vue `vue`)만. 동적 `import()`·`require()`는 거부한다. 스타일 파일은 `@use`·`@import`로 `src/` 안 상대 경로(색 토큰 파일 포함)만, Tailwind 색 토큰 파일의 `tailwindcss`는 정적 파일이라 검사하지 않는다.
  5. 통과한 AI 파일은 같은 경로의 정적 파일(기본 `App`, `app.scss`·`app.css`)을 대신한다.
- 진행 표시: "요청 중 → 역할·받은 글자 수(`progress` 이벤트) → ZIP 만드는 중 → 완료" 단계만 보인다. 응답 원문은 화면·로그에 넘기지 않는다. 생성 중에는 [중지]만 누를 수 있다.
- 출력 잘림: AI 서버가 컴포넌트를 1개만 요청하는 지시를 더해 한 번 자동 재시도한다.
- 실패(키 오류·한도·네트워크·시간 초과·잘림 재시도 후 실패·파싱·검증 실패·중지): 사유를 보여 주고 [다시 시도]와 [AI 없이 내려받기] 중에서 고르게 한다. 자동으로 내려받지 않는다. 공급사 키 오류면 AI 연결 관리를 안내한다.
- 완료: ZIP을 내려받고, `rationale`을 텍스트로 보여 주며, 만든 파일 목록에서 AI 파일을 "AI"로 표시한다.
- 시작값: 최대 출력 16,000 토큰, 타임아웃 120초. 연결·모델은 요청에서 고르거나 기본 연결·기본 모델을 쓴다.

#### AI 채팅 응답
AI 응답 한 번은 **되묻기**(`question`) 또는 **후보 추천**(`recommendation`) 중 하나다 (`type`으로 구분하는 zod `discriminatedUnion`). 두 형식 모두 지금까지 파악한 요구 `brief`를 함께 돌려준다. 후보 하나는 `data.md`의 `PaletteCandidate`이고, 이전 설계의 단일 `PaletteRecommendation`(팔레트 + 근거 + 참고 배색 + 레퍼런스)에 `id`·`name`·`summary`를 더한 것이다. 실제 wiki로 써 보면서 필드를 조정할 수 있다.

되묻기:
```json
{
  "type": "question",
  "message": "string (한국어, 한 가지 질문)",
  "brief": {
    "category": "landing | dashboard | poster | mobile | null",
    "subject": "string | null (업종·대상. 예: 성수동 베이커리 카페)",
    "moods": ["string (예: 따뜻한, 빈티지)"],
    "mustUse": ["#RRGGBB"],
    "avoid": ["string (예: 형광색)"]
  }
}
```

후보 추천:
```json
{
  "type": "recommendation",
  "message": "string (한국어. 후보를 어떻게 나눴는지 한두 문장)",
  "brief": { "category": "landing", "subject": "...", "moods": ["..."], "mustUse": [], "avoid": [] },
  "candidates": [
    {
      "id": "a",
      "name": "string (한국어 짧은 이름. 예: 아침 크림 베이커리)",
      "summary": "string (한국어 한 줄)",
      "palette": {
        "primary": "#RRGGBB",
        "secondary": "#RRGGBB",
        "accent": "#RRGGBB",
        "background": "#RRGGBB",
        "surface": "#RRGGBB",
        "textPrimary": "#RRGGBB",
        "textMuted": "#RRGGBB"
      },
      "rationale": "string (한국어. 어떤 사례·규칙을 어떻게 적용했는지)",
      "sources": [
        { "file": "07-mood-two-tones.md", "label": "빈티지 ④ Butter + Red" }
      ],
      "references": [
        {
          "name": "SAVEE",
          "url": "https://savee.com/",
          "query": "vintage bakery poster hand drawn",
          "reason": "string (한국어. 이 사이트에서 무엇을 보면 좋은지)"
        }
      ]
    }
  ]
}
```
- `candidates`는 2~3개. `id`는 응답 안에서 겹치지 않는 짧은 문자열이다. 화면의 `key`는 앱이 붙이는 응답 번호 + `id`로 만든다.
- `brief.category`는 카테고리 열거값이나 `null`만 허용한다. `mustUse`는 HEX 형식만 남기고 나머지는 버린다.
- 받은 `textPrimary`·`textMuted`는 그대로 쓰지 않고 `colorEngine`의 WCAG 보정을 다시 거친다.
- 후보마다 `sources`는 0~3개, `references`는 0~3개. `<design_wiki>`가 비어 있으면 둘 다 빈 배열이어야 한다.
- 검증에 실패한 `sources`·`references` 항목은 버리고 나머지만 표시한다. 팔레트 HEX가 잘못된 후보는 그 후보만 버린다. 남은 후보가 없으면 응답 전체를 검증 실패로 처리한다.
- `message`·`name`·`summary`·`rationale`은 React 텍스트 노드로만 그린다. 길이 상한(구현 시 상수)을 넘으면 자른다.

### 응답 처리 순서
1~5단계는 AI 서버가 역할마다 한다. 웹은 받은 `result`를 zod로 다시 확인한다.
1. 스트림 청크를 이어 붙인다.
2. 안전 JSON 추출: 첫 `{`부터 마지막 `}`까지 잘라낸다 (코드 펜스·앞뒤 문장 제거).
3. `JSON.parse` → zod 스키마 검증.
4. 색 값 HEX 검증, 파일 경로 검증 (생성 파일 경로·import는 API 서버가 한 번 더).
5. (팔레트) 후보마다 `sources[].file`이 이번 요청의 `<design_wiki>`에 들어간 파일인지, `references[].url`이 `https`이고 호스트가 `<design_wiki>` 본문에 등장한 URL의 호스트 중 하나인지 확인한다. 아니면 그 항목을 버린다.
6. (팔레트, 웹) 검증을 통과한 응답을 대화 내역에 AI 메시지로 넣는다. 다음 요청에는 이 검증된 값을 다시 직렬화해 보낸다.
7. 실패 시 아래 "에러 응답 형식"에 따라 처리한다. 실패한 요청의 사용자 메시지는 대화에 남기고 [다시 시도]로 같은 내역을 다시 보낸다.

### AI 채팅 대화 규칙
| 항목 | 규칙 |
| --- | --- |
| 첫 메시지 | 앱이 띄우는 질문 템플릿 (AI 호출 없음). [템플릿 넣기]로 입력란에 채울 수 있다 |
| 되묻기 상한 | 연속 `question` 응답이 3번이면 다음 사용자 메시지에 `<must_recommend/>`를 붙인다 |
| 입력 제한 | 사용자 메시지 1,000자, 대화 20턴(사용자 메시지 기준). 넘으면 [새 대화]를 안내한다 |
| 진행 표시 | 응답은 JSON이라 글자를 흘려 보여 주지 않는다. "추천을 만드는 중…"과 받은 글자 수를 보여 주고 [중지]로 요청을 취소한다 (`AbortController`) |
| 키워드 | wiki 연관도 점수의 키워드는 마지막으로 검증된 `brief`의 `subject`·`moods`에서 뽑는다. 첫 요청은 키워드 없이 카테고리 점수만 쓴다 |
| 보관 | 대화·후보·`brief`는 메모리(스토어)에만 둔다. 새로고침, [새 대화] 시 지운다 |
| 로그아웃·만료 | 로그아웃하거나 리프레시까지 만료되면 진행 중 요청을 끊고 입력을 막는다. 대화 내용은 메모리에 남겨 둔다 |

### 연결 테스트
`POST /api/connections/:id/test`와 연결 추가는 API 서버가 공급사의 모델 조회 API를 부른다. 토큰을 쓰지 않으므로 비용이 없다.

결과 분류(`status`): `connected` / `invalid-key`(401, Gemini는 400 + `API_KEY_INVALID`) / `forbidden`(403) / `model-not-found`(404·목록에 없음) / `rate-limited`(429) / `unavailable`(5xx) / `network`(연결 실패) / `timeout`(15초). 결과는 응답으로만 주고 저장하지 않는다.

## 실시간 이벤트
에이전트 응답은 **SSE**로 받는다. 공급사 → AI 서버 → API 서버 → 웹으로 이어지고, API 서버는 이벤트를 그대로 중계한다 (생성 결과만 검증 후 바꿔 보낸다). 공유 링크는 주소 해시만 쓰고 네트워크 이벤트가 없다.

| 이벤트 (`event:`) | 데이터 | 설명 |
| --- | --- | --- |
| `progress` | `{ role: 'art-director' \| 'color-designer' \| 'ui-designer' \| 'accessibility-reviewer', receivedChars: number, attempt: number }` | 지금 일하는 역할과 받은 글자 수. 응답 원문은 보내지 않는다 |
| `result` | 팔레트: "AI 채팅 응답" 스키마(`question` \| `recommendation`). 생성: `{ rationale, files[] }` (API 서버 검증 통과분) | 마지막 이벤트 |
| `error` | `{ code }` (아래 "에러 응답 형식") | 마지막 이벤트 |

- 15초마다 주석 줄(`: ping`)을 보내 프록시·브라우저가 연결을 끊지 않게 한다.
- 웹이 요청을 끊으면(`AbortController`) API 서버가 AI 서버 요청을 끊고, AI 서버는 공급사 스트림을 닫는다.
- `POST` + SSE이므로 웹은 `EventSource` 대신 `fetch` 스트림으로 읽는다 (`lib/apiClient`).

## 실행용 페이지 메시지 (#39)
앱과 실행용 페이지(`runner.html`, opaque origin)는 `postMessage`로만 주고받는다. 메시지 이름·형식은 `core/runProtocol.ts`에 있다. 실행용 페이지의 출처는 늘 `"null"`이므로 출처 대신 `event.source`로 상대를 확인한다. 앱이 받는 메시지는 신뢰하지 않는 입력이며 zod로 검증하고(`core/runMessages.ts`), 모르는 `type`·필드는 버린다. 앱은 사용자 HTML을 파싱하거나 자기 DOM에 넣지 않는다.

| 메시지 | 방향 | 페이로드 | 설명 |
| --- | --- | --- | --- |
| `pk:ready` | 실행용 → 앱 | 없음 | 실행용 페이지가 준비됐다. 앱은 이때 지금 실행 요청을 보낸다 |
| `pk:hello` | 앱 → 실행용 | 없음 | iframe을 불러올 때마다 준비됐는지 묻는다. 앱이 듣기 전에 온 `pk:ready`를 놓치지 않게 한다. 3초 안에 `pk:ready`가 없으면 프리뷰에 "실행용 페이지를 불러오지 못했습니다"와 [다시 불러오기]를 보여 준다 |
| `pk:run` | 앱 → 실행용 | `runId`(정수), `entry`(실행할 HTML 경로), `files`(`{ path, kind, content }[]`, 이미지는 data URL), `force` | 실행 문서를 만들어 그린다. `force`가 아니고 골격(스타일을 비운 문서)이 이전과 같으면 스타일만 바꾼다 |
| `pk:report` | 실행용 → 앱 | `runId`, `mode`(`render`·`styles`), `needsBuild`(경로 목록), `issues`(`{ kind, ref, from }[]`) | 실행 결과. `issues.kind`는 `missing`·`external`·`bare-import`·`cycle`이다 |
| `pk:console` | 실행용 → 앱 | `runId`, `level`(`log`·`info`·`warn`·`error`), `text`(2,000자 이하) | 실행 코드의 `console` 출력. 인자는 안쪽 문서에서 글자로 바꿔 보낸다 |
| `pk:error` | 실행용 → 앱 | `runId`, `message` | 처리되지 않은 오류·Promise 거부 |
| `pk:navigate` | 실행용 → 앱 | `runId`, `href`(문서에 적힌 그대로) | 링크 클릭. 앱이 작업 공간 경로로 풀어 있는 HTML이면 열고, 아니면 콘솔에 알린다 |
| `pk:styles` | 실행용 → 안쪽 문서 | `styles`(`{ path, css }[]`) | 같은 경로의 `<style data-pk-style>` 내용만 바꾼다 |
| `pk:eval` | 앱 → 실행용 → 안쪽 문서 | `code`(10,000자 이하) | 콘솔 입력줄의 JS. 안쪽 문서가 `eval` 없이 인라인 `<script>`로 실행한다: 식으로 먼저 실행해 결과를 `pk:console`로 돌려주고, 식이 아니면 문장으로 실행한다. 실행용 페이지가 준비되지 않았으면 앱이 보내지 않고 콘솔에 알린다 |

- `console`·`error`·`navigate`의 `runId`는 지금 그려진 문서의 실행 번호다. 앱은 마지막 `render` 보고의 번호와 다르면 버린다 (이전 실행의 늦은 메시지).
- 앱 → 실행용 메시지의 대상 출처는 `"*"`다 (opaque origin이라 지정할 수 없다). 보내는 값은 작업 공간 파일뿐이고 키·대화·프롬프트는 넣지 않는다.
- 실행용 페이지는 `event.source === parent`인 메시지만 실행 요청으로 받고, 안쪽 iframe에서 온 메시지만 앱으로 넘긴다.
- 프리뷰 새 탭(`BroadcastChannel` `palettekit-preview`): 새 탭이 `{ type: 'hello' }`를 보내면 작업 공간 탭이 `{ type: 'run', request }`(위 `pk:run`과 같은 형식)를 보내고, 이후 실행할 때마다 보낸다.

## 에러 응답 형식
AuthBase와 같은 형식 하나로 통일한다: `{ error: { code, message, details? } }`. `code`는 `UPPER_SNAKE_CASE`, `message`는 사용자에게 보이지 않는 짧은 영어 설명, `details`는 검증 실패 필드와 규칙만이다. 화면 문구는 웹이 `code`로 고른다. 에러·로그에 키, 비밀번호, 토큰, 프롬프트, wiki 본문, 응답 원문을 넣지 않는다.

| 구분 | HTTP / 코드 | 원인 | 웹 처리 |
| --- | --- | --- | --- |
| 요청 형식 | 400 `VALIDATION_ERROR` · `INVALID_JSON` | zod 검증 실패, JSON 아님 | 입력란 옆 안내 |
| 전송 암호화 | 400 `INVALID_ENCRYPTED_PAYLOAD` · `TRANSPORT_CHALLENGE_INVALID` · `TRANSPORT_KEY_MISMATCH` | 평문·변조·다른 용도 봉투, challenge 만료·재사용, 서버 키 바뀜 | 공개키·challenge를 다시 받아 한 번 재시도 |
| 로그인 필요 | 401 `UNAUTHORIZED` | 액세스 토큰 없음·만료·위조 | 리프레시 후 한 번 재시도, 실패하면 로그인 창 (하던 대화는 메모리에 남김) |
| 리프레시 실패 | 401 `INVALID_REFRESH_TOKEN` | 리프레시 없음·만료·폐기·재사용 | 로그인 창 |
| 로그인 실패 | 401 `INVALID_CREDENTIALS` | 이메일·비밀번호 불일치 (어느 쪽인지 알리지 않음) | 폼 안내 |
| HTTPS | 403 `HTTPS_REQUIRED` | 운영에서 HTTP 요청 | — |
| 남의 데이터 | 404 `NOT_FOUND` | 없는 경로, 다른 회원의 연결 id | 목록 새로고침 (존재 여부를 알리지 않음) |
| 가입 중복 | 409 `EMAIL_ALREADY_EXISTS` | 이미 가입한 이메일 | 폼 안내 |
| 본문 크기 | 413 `PAYLOAD_TOO_LARGE` | 본문 상한 초과 | 안내 |
| 시도 제한 | 429 `TOO_MANY_REQUESTS` | 로그인·가입·일반 요청 과다 | 기다리라는 안내 |
| 주소 거부 | 400 `INVALID_BASE_URL` | https 아님·사설/내부 IP·해석 실패 | 연결 추가 폼 안내 |
| 공급사 키 거부 | 422 `PROVIDER_REJECTED_KEY` | 연결 추가 때 공급사 401·403 | 연결 추가 폼 안내 (저장하지 않음) |
| 에이전트 (SSE `error`) | `NO_CONNECTION` | 기본 연결이 없음 | AI 연결 관리 열기 |
| | `PROVIDER_INVALID_KEY` · `PROVIDER_FORBIDDEN` · `MODEL_NOT_FOUND` | 공급사가 키·모델 거부 | AI 연결 관리 안내 + [다시 시도] |
| | `PROVIDER_RATE_LIMITED` · `PROVIDER_UNAVAILABLE` · `NETWORK_ERROR` · `TIMEOUT` | 공급사 한도·장애·연결 | [다시 시도] |
| | `OUTPUT_TRUNCATED` | 출력 토큰 한도 (생성은 한 번 자동 재시도 후) | [다시 시도] |
| | `PARSE_FAILED` · `INVALID_RESPONSE` | JSON 추출·스키마 검증 실패 | [다시 시도] |
| | `REVIEW_FAILED` | 접근성 검수 되돌리기 상한 초과 | [다시 시도] |
| | `UNSAFE_FILES` | 생성 파일 경로·import 위반 | [다시 시도] · [AI 없이 내려받기] |
| | `ABORTED` | 사용자 [중지] | "중지했습니다" |
| 서버 오류 | 500 `INTERNAL_ERROR` · 503 `AI_UNAVAILABLE` | 서버 예외·AI 서버 응답 없음 (내부 정보는 응답에 싣지 않음) | 잠시 후 다시 시도 |
| 공유 링크 해시 오류 | (브라우저) | 잘못된 카테고리·HEX | 해시 무시, 기본 팔레트, 안내 토스트 |
| 인앱 브라우저 | (브라우저) | 앱 내부 브라우저 | 외부 브라우저 안내 배너 |

## 구현 시 정할 항목 (PR에서 확인)
- 공급사별 대화 API 선택(OpenAI Chat Completions·Responses 등)과 JSON 모드 옵션 — LangChain 통합이 지원하는 방식 안에서 정한다.
- 역할별 최대 출력 토큰 시작값 — 팔레트 약 4천, 생성 약 1만 6천에서 출발해 써 보면서 조정한다.
- 모델 목록에서 채팅 가능한 모델을 거르는 공급사별 기준.
- 응답 텍스트 길이 상한(`message`·`name`·`summary`·`rationale`)은 지금 값을 이어 쓴다 (#17).

## 미정·확인 필요
- 없음. 접근성 검수 되돌리기 상한을 넘으면 `REVIEW_FAILED`로 끝낸다 (#50).
