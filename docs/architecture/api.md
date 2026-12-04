# API·이벤트 계약

PaletteKit에는 자체 서버 API가 없다. 이 문서는 **브라우저가 AI 공급사를 직접 호출하는 계약**(요청 프롬프트, 응답 JSON 스키마, 스트리밍, 에러 처리)을 다룬다.
공급사별 세부 정보와 모델 ID는 `../../.claude/wiki/integrations.md`에 있고, 구현 시 공식 문서로 다시 확인한다.

## REST API
### 자체 API
없음.

### AI 공급사 호출
| 공급사 | 메서드 | 엔드포인트 | 인증 | JSON 응답 옵션 | 비고 |
| --- | --- | --- | --- | --- | --- |
| Anthropic | POST | `https://api.anthropic.com/v1/messages` | `x-api-key` 헤더 | — (프롬프트로 JSON 강제) | `anthropic-dangerous-direct-browser-access: true` 헤더 필수 |
| OpenAI | POST | `https://api.openai.com/v1/chat/completions` | `Authorization: Bearer` 헤더 | `response_format: { type: "json_object" }` | |
| Google Gemini | POST | `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` | `x-goog-api-key` 헤더 | `responseMimeType: "application/json"` | 키를 `?key=` 쿼리로 보내지 않는다 (URL에 키가 남지 않게) |

모든 호출은 어댑터(`src/adapters/`)를 거치고, 공통 인터페이스로 결과를 돌려준다.

### 요청 구성
1. **시스템 프롬프트** (마스터 프롬프트, 영어)
   - `<design_wiki>`가 있으면 그 안의 색 규칙·브랜드 가이드·타이포 제약을 최우선으로 따른다.
   - 응답은 아래 스키마의 **순수 JSON만** 반환한다. 코드 펜스와 대화체 문장을 넣지 않는다.
   - 외부 UI·아이콘 라이브러리를 import하지 않는다. 시맨틱 HTML과 인라인 `<svg>`만 쓴다.
   - 카테고리 적합성: `poster`는 A4 비율(1 / 1.414) 단일 포스터 + `@media print`, 나머지는 60-30-10 팔레트를 적용한 반응형 UI 프로토타입.
   - (팔레트 추천) `<design_wiki>`의 배색 사례(포스터 배색·업종별 3색·무드별 투톤)에서 키워드·카테고리에 맞는 사례를 골라 출발점으로 삼고, 고른 사례를 `sources`에 파일명과 사례 이름으로 적는다. 사례를 그대로 복사하지 말고 `data.md`의 "3색 배색 → 7색 팔레트 확장 규칙"(고정 규칙)으로 7색 팔레트를 만든다.
   - (팔레트 추천) `<design_wiki>`에 있는 레퍼런스 사이트 중에서만 1~3곳을 골라 `references`에 적는다. 검색 키워드는 "분야 + 대상 + 표현" 형식의 영어로 쓴다 (예: `vintage bakery poster hand drawn`). wiki에 없는 사이트·URL을 만들어 내지 않는다.
2. **사용자 메시지**
   - `<design_wiki>` 블록 (없으면 생략) — 문서마다 `### [Reference: wiki/<파일명>]` 머리말, 문서 사이 `---` 구분, 문자 수 예산 안에서 연관도 순
   - 카테고리, 기준색, 분위기 키워드, 현재 팔레트(스캐폴딩 시), 프레임워크·스타일링, 커스텀 프롬프트
   - 로컬 폴더 경로, OS 사용자명, `wiki/` 밖 파일 내용은 넣지 않는다.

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
- AI가 만드는 `files`: `src/App.tsx`(Vue는 `src/App.vue`), `src/styles/_theme.scss`, 핵심 UI 컴포넌트 2~3개.
- `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`은 AI가 만들지 않고 `templates.ts`의 정적 템플릿으로 쓴다.
- API 키가 없으면 AI를 호출하지 않는다. 정적 템플릿과 색 토큰 파일, 그리고 템플릿에 들어 있는 기본 `App` 화면만 쓴다.
- AI 파일의 `path`는 `src/` 하위 상대 경로만 허용한다 (`data.md`의 `GeneratedFile` 제약). 루트 파일은 정적 템플릿만 쓴다.

#### 팔레트 추천
설계 원본은 "팔레트와 추천 사유(`rationale`)를 JSON으로 수신"한다고만 적었다. 아래는 `ColorPalette` 타입에 참고 배색(`sources`)과 레퍼런스(`references`)를 더한 확정 형식이다 (`data.md`의 `PaletteRecommendation`). 실제 wiki로 써 보면서 필드를 조정할 수 있다.
```json
{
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
```
- 받은 `textPrimary`는 그대로 쓰지 않고 `colorEngine`의 WCAG 보정을 다시 거친다.
- `sources`는 0~3개, `references`는 0~3개. `<design_wiki>`가 비어 있으면 둘 다 빈 배열이어야 한다.
- 검증에 실패한 `sources`·`references` 항목은 버리고 나머지만 표시한다. 팔레트 자체는 이 때문에 실패시키지 않는다.

### 응답 처리 순서
1. 스트림 청크를 이어 붙인다.
2. 안전 JSON 추출: 첫 `{`부터 마지막 `}`까지 잘라낸다 (코드 펜스·앞뒤 문장 제거).
3. `JSON.parse` → zod 스키마 검증.
4. 색 값 HEX 검증, 파일 경로 검증.
5. (팔레트 추천) `sources[].file`이 이번 요청의 `<design_wiki>`에 들어간 파일인지, `references[].url`이 `https`이고 호스트가 `<design_wiki>` 본문에 등장한 URL의 호스트 중 하나인지 확인한다. 아니면 그 항목을 버린다.
6. 실패 시 아래 "에러 응답 형식"에 따라 처리한다.

### 연결 테스트
키 설정 창의 [연결 테스트]는 선택한 공급사의 모델 조회 API를 부른다. 토큰을 쓰지 않으므로 비용이 없다.

| 공급사 | 요청 |
| --- | --- |
| Anthropic | `GET https://api.anthropic.com/v1/models/{model}` (`x-api-key`, `anthropic-version`, 직접 호출 헤더) |
| OpenAI | `GET https://api.openai.com/v1/models/{model}` (`Authorization: Bearer`) |
| Google Gemini | `GET https://generativelanguage.googleapis.com/v1beta/models/{model}` (`x-goog-api-key`) |

결과 분류: 2xx 연결됨 / 401 키 오류(Gemini는 400 + `API_KEY_INVALID`) / 403 권한 없음 / 404 모델 없음 / 429 한도 초과 / 5xx 공급사 장애 / 연결 실패·CORS 차단 / 시간 초과(15초). 결과는 메모리에만 두고 저장하지 않는다.

## 실시간 이벤트
자체 실시간 서버는 없다. 팔레트 추천과 프로젝트 생성 모두 AI 응답을 **SSE 스트리밍**(`stream: true`)으로 받는다.

| 이벤트 | 방향 | 페이로드 | 설명 |
| --- | --- | --- | --- |
| 스트림 청크 | 공급사 → 브라우저 | 공급사별 SSE 형식 (어댑터가 텍스트 조각으로 정규화) | 연결을 유지해 백그라운드 탭 스로틀링을 줄이고, 진행률을 표시한다 |
| 스트림 종료 | 공급사 → 브라우저 | 종료 사유 (정상 / 토큰 한도 등) | 토큰 한도로 끝났으면 잘림으로 처리한다 |
| 생성 진행률 | 어댑터 → UI | 받은 파일 수·상태 | `ScaffoldModal` 진행률 표시 (형식은 구현 시 정함) |

## 에러 응답 형식
공급사 에러를 앱 내부 에러 종류로 바꿔 화면에 한국어로 안내한다. 에러 메시지·로그에 키, 프롬프트, `wiki/` 본문, 응답 원문을 넣지 않는다.

| 상황 | 원인 | 처리 |
| --- | --- | --- |
| 401 | 잘못된 키 | "API 키를 확인해 주세요" 안내 + 키 재입력 모달 |
| 429 | 요청 한도·크레딧 소진 | 한도 안내 토스트 |
| 네트워크·CORS 실패 | 연결 끊김, CSP 차단 | 재시도 안내 |
| JSON 추출·파싱 실패 | 코드 펜스·불완전 응답 | 추출 재시도 후 실패하면 재생성 안내 |
| 스키마 검증 실패 | 필드 누락·형식 오류·잘못된 HEX | 재생성 안내 |
| 출력 잘림 | 출력 토큰 한도 | 재생성 안내 (파일 수 제한으로 예방) |
| 경로 검증 실패 | 허용 루트 밖·`..` 포함 경로 | 해당 파일 쓰지 않고 안내 |
| `SecurityError` | 시스템 루트·민감 폴더 선택 | "새 하위 폴더를 만들어 선택해 주세요" |
| File System Access 미지원 | Safari·Firefox 등 | ZIP 다운로드로 전환 |
| 인앱 브라우저 접속 | 카카오톡·슬랙 등 앱 내부 브라우저 | Chrome·Edge 외부 브라우저 열기 안내 배너 |
| API 키 없음 | 키 미설정 | AI 추천·프로젝트 생성 버튼 비활성화, 키 설정 안내 |

## 구현 시 정할 항목 (PR에서 확인)
설계 단계에서 정하지 않고, 구현하면서 정한 뒤 PR에서 확인받는다.
- `AIAdapter` 공통 인터페이스의 함수 형태, 내부 에러 종류 이름, 생성 진행률 이벤트 형식 (Step 3)
- 공급사별 기본 모델: 각 공급사의 중간급 모델을 기본으로 두고 사용자가 바꿀 수 있게 한다. 모델 ID는 구현할 때 공식 문서로 확인한다 (`../../.claude/wiki/integrations.md`).
- 시작값: 팔레트 추천은 최대 출력 약 2천 토큰·타임아웃 60초, 프로젝트 생성은 약 1만 6천 토큰·120초. 써 보면서 조정한다.
- 출력 잘림: 생성 파일 수를 줄여 한 번 자동 재시도하고, 그래도 실패하면 재생성을 안내한다.

## 미정·확인 필요
- 미정: `vanilla` 프레임워크일 때 AI가 만들 진입 파일 이름 (설계에는 `App.tsx`·`App.vue`만 있다)
- 미정: 스타일링이 `tailwind`·`css`일 때 `_theme.scss` 대신 만들 파일 (설계 예시는 SCSS 기준)
