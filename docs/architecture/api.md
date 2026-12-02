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
    { "path": "src/styles/_tokens.scss", "content": "string" },
    { "path": "src/App.tsx", "content": "string" }
  ]
}
```
- `files`는 핵심 UI·스타일 파일 3~5개. `package.json`, `tsconfig.json`, `vite.config.ts` 등 설정 파일은 앱 내장 정적 템플릿이 만든다.
- 각 `path`는 `data.md`의 `GeneratedFile` 제약(상대 경로, 허용 출력 루트)을 통과해야 쓴다.

#### 팔레트 추천 (`미정`)
설계는 "팔레트와 추천 사유(`rationale`)를 JSON으로 수신"한다고만 적고 스키마를 정의하지 않았다. 아래는 `ColorPalette` 타입에서 가져온 **제안**이다.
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
  "rationale": "string (한국어, 참조한 wiki 파일명 포함)"
}
```
- 받은 `textPrimary`는 그대로 쓰지 않고 `colorEngine`의 WCAG 보정을 다시 거친다.

### 응답 처리 순서
1. 스트림 청크를 이어 붙인다.
2. 안전 JSON 추출: 첫 `{`부터 마지막 `}`까지 잘라낸다 (코드 펜스·앞뒤 문장 제거).
3. `JSON.parse` → zod 스키마 검증.
4. 색 값 HEX 검증, 파일 경로 검증.
5. 실패 시 아래 "에러 응답 형식"에 따라 처리한다.

## 실시간 이벤트
자체 실시간 서버는 없다. AI 응답을 **SSE 스트리밍**(`stream: true`)으로 받는다.

| 이벤트 | 방향 | 페이로드 | 설명 |
| --- | --- | --- | --- |
| 스트림 청크 | 공급사 → 브라우저 | 공급사별 SSE 형식 (어댑터가 텍스트 조각으로 정규화) | 연결을 유지해 백그라운드 탭 스로틀링을 줄이고, 진행률을 표시한다 |
| 스트림 종료 | 공급사 → 브라우저 | 종료 사유 (정상 / 토큰 한도 등) | 토큰 한도로 끝났으면 잘림으로 처리한다 |
| 생성 진행률 | 어댑터 → UI | 받은 파일 수·상태 | `ScaffoldModal` 진행률 표시 (형식 `미정`) |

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

## 미정·확인 필요
- 미정: 팔레트 추천 응답 스키마 — 위 제안으로 확정할까요?
- 미정: `AIAdapter` 공통 인터페이스 시그니처와 내부 에러 타입(종류 이름) — 구현 착수 시 확정
- 미정: 공급사별 기본 모델, 최대 출력 토큰, 요청 타임아웃
- 미정: 출력 잘림 시 자동 재시도 여부와 횟수
- 미정: 허용 출력 루트 목록 — `src/`만 허용할까요? (예: `public/`, 루트의 `index.html` 포함 여부)
- 미정: 생성 진행률 이벤트 형식
