# 데이터 아키텍처

DB가 없다. 이 문서는 **도메인 타입**, **데이터가 머무는 위치(메모리·브라우저 저장소·AI 공급사)**, **보존·삭제**를 다룬다.

## 데이터 모델 (ERD)
설계 문서의 TypeScript 타입 간 관계다. 테이블이 아니라 메모리상 객체다.
```mermaid
erDiagram
  CHAT_SESSION ||--o{ CHAT_MESSAGE : holds
  CHAT_SESSION ||--o| DESIGN_BRIEF : "latest"
  CHAT_MESSAGE ||--o{ PALETTE_CANDIDATE : "recommendation has 2-3"
  PALETTE_CANDIDATE ||--|| COLOR_PALETTE : contains
  PALETTE_CANDIDATE ||--o{ PALETTE_SOURCE : cites
  PALETTE_CANDIDATE ||--o{ REFERENCE_LINK : suggests
  APPLIED_PALETTE ||--|| COLOR_PALETTE : uses
  WIKI_DOC ||--o{ PALETTE_SOURCE : "referenced by"
  PROJECT_SCAFFOLD_SPEC ||--|| COLOR_PALETTE : uses
  PROJECT_SCAFFOLD_SPEC ||--o{ GENERATED_FILE : produces
  WIKI_DOC }o--|| PROJECT_SCAFFOLD_SPEC : "context for"
  CHAT_SESSION {
    number questionStreak "연속 되묻기 횟수 (메시지에서 계산)"
    number receivedChars "대기 중 받은 글자 수"
  }
  CHAT_MESSAGE {
    string id "앱이 붙이는 번호"
    string role "template | user | assistant | notice"
    string kind "text | question | recommendation | error"
    string text "React 텍스트로만 표시"
  }
  DESIGN_BRIEF {
    DesignCategory category "또는 null"
    string subject "업종·대상"
    string moods "목록"
    string mustUse "HEX 목록"
    string avoid "목록"
  }
  PALETTE_CANDIDATE {
    string id
    string name "한국어 짧은 이름"
    string summary "한 줄"
    string rationale "한국어 추천 근거"
  }
  APPLIED_PALETTE {
    string source "ai | shared"
    string label "후보 이름 (ai일 때)"
  }
  PALETTE_SOURCE {
    string file "wiki 파일명"
    string label "예: 빈티지 ④ Butter + Red"
  }
  REFERENCE_LINK {
    string name "사이트 이름"
    string url "https, wiki에 있는 사이트만"
    string query "검색 키워드"
    string reason "왜 이 사이트인지"
  }
  COLOR_PALETTE {
    string primary
    string secondary
    string accent
    string background
    string surface
    string textPrimary "WCAG 보정"
    string textMuted
  }
  PROJECT_SCAFFOLD_SPEC {
    DesignCategory category
    TargetFramework framework
    TargetStyling styling
    string customPrompt "선택"
  }
  GENERATED_FILE {
    string path
    string content
  }
  WIKI_DOC {
    string filename
    string content
    number relevanceScore
  }
```

열거형:
```ts
type DesignCategory = 'landing' | 'dashboard' | 'poster' | 'mobile';
type TargetFramework = 'react' | 'vue' | 'vanilla';
type TargetStyling = 'scss' | 'tailwind' | 'css';
type AIProvider = 'anthropic' | 'openai' | 'gemini';
type HarmonyRule = 'complementary' | 'analogous' | 'triadic';
```

## 엔티티 설명
| 엔티티 | 설명 | 주요 제약 |
| --- | --- | --- |
| `ColorPalette` | 팔레트 색 7개. 프리뷰·코드 변환·스캐폴딩의 입력 | 모든 색은 `#RRGGBB` HEX로 검증. `textPrimary`·`textMuted`는 배경 대비 4.5:1 이상 (아래 "텍스트 대비 보정"). AI가 준 값은 zod 검증 후 사용 |
| `ChatSession` | AI 채팅 한 번의 대화: 메시지 목록, 응답 대기 중 받은 글자 수 | 메모리(스토어)에만 둔다. 새로고침·[새 대화] 시 지운다. 사용자 메시지 1,000자, 20턴. 마지막 `brief`·연속 되묻기 횟수·사용자 메시지 수는 메시지 목록에서 계산하고 저장하지 않는다 (`store/chatSelectors.ts`) |
| `ChatMessage` | 대화 메시지 하나. `template`(앱 질문 템플릿), `user`, `assistant`(되묻기·후보 추천), `notice`(에러·중지·키 삭제 안내) | AI가 준 글은 검증 후 React 텍스트로만 표시. `template`·`notice`는 AI에 보내지 않는다 |
| `DesignBrief` | AI가 대화에서 파악한 요구: 카테고리, 업종·대상, 분위기, 꼭 쓸 색, 피할 것 | `category`는 열거값 또는 `null`, `mustUse`는 HEX만. wiki 키워드 점수와 후보 적용 시 카테고리 이동에 쓴다 |
| `PaletteCandidate` | AI 후보 하나: `id` + 이름 + 한 줄 요약 + 팔레트 + 근거 + 참고 배색 + 레퍼런스 (이전 설계의 `PaletteRecommendation`에 `id`·`name`·`summary`를 더함) | 응답 스키마는 `api.md`. 응답 하나에 2~3개 |
| `AppliedPalette` | 기준색에서 계산하지 않고 적용한 팔레트: AI 후보, 공유 링크, 컬러 패드로 직접 고친 팔레트(`custom`) | AI·공유는 텍스트 색을 WCAG 재보정 후 저장. 직접 고른 역할(`manualRoles`)은 보정하지 않고, 배경을 바꾸면 직접 고르지 않은 글자 색만 재보정하며 4.5:1 미만이면 경고한다 (#42). 조화 규칙을 바꾸면 지운다. 저장하지 않는다 |
| `EditorLayout` | 편집기 칸 배치 트리(잎: 칸의 탭·활성 탭, 가지: 좌우·상하 분할과 비율), 마지막으로 쓴 칸 (#43) | 메모리(스토어)에만 둔다. 칸 최대 4개. 새로고침하면 처음 세 칸(HTML / `script.js` / 스타일, #45) |
| `PreviewState` (공유 링크) | 카테고리 + 팔레트 7색. 프리뷰 새 탭과 공유 링크가 같은 해시 형식을 쓴다 | 받은 해시는 신뢰하지 않는 입력. 카테고리 열거값·HEX 형식만 통과, 다른 필드는 무시 |
| `PaletteSource` | AI가 근거로 삼은 wiki 배색 사례 (파일명 + 사례 이름) | `file`은 이번 요청의 `<design_wiki>`에 들어간 파일명이어야 한다. 아니면 표시하지 않는다 |
| `ReferenceLink` | 더 찾아볼 디자인 레퍼런스 사이트와 검색 키워드 | `url`은 `https`이고, 호스트가 이번 요청의 `<design_wiki>`에 등장한 URL의 호스트 중 하나여야 한다. 최대 3개 |
| `ProjectScaffoldSpec` | 프로젝트 생성 요청 스펙 | `category`·`framework`·`styling`은 열거형 값만 허용 |
| `GeneratedFile` | 생성할 파일 하나 (정적 템플릿 또는 AI) | `path`는 상대 경로만, `..`·절대 경로 거부, 허용 출력 루트 밖 거부. AI 파일은 `api.md` "AI가 만들 수 있는 경로"와 import 허용 범위 안에서만 (#31) |
| `WorkspaceFile` | 작업 공간 파일 하나: `/` 구분 상대 경로, 종류(`text`·`image`), 출처(`generated` 출력 파일·`user` 새로 만들거나 올린 파일), 내용(텍스트 또는 이미지 data URL), 고침 여부 (#33, #34) | 메모리(스토어)에만 둔다. 출력 파일은 고치기 전까지 팔레트·카테고리에서 계산하고 저장하지 않는다. 경로는 상대 경로만, `..`·빈 세그먼트·금지 문자 거부. 업로드는 텍스트·이미지 형식, 파일당 5MB. 시작값 상한: 파일 300개, 전체 50MB |
| 출력 파일 (작업 공간 처음 파일) | `preview/landing·dashboard·poster·mobile.html`(완전한 HTML 문서, `../tokens.css`·`wireframe.css`·`../script.js` 연결), `preview/wireframe.css`(기존 와이어프레임 레이아웃, `--pk-*` 변수만 사용), `tokens.css` (#33, #39, #45). 처음 파일에는 출처 없는 빈 사용자 파일 `script.js`도 있다 | 고치기 전까지 팔레트·카테고리에서 계산한다. `wireframe.css`는 팔레트와 무관한 고정 내용이다. SCSS·Tailwind 출력은 작업 공간에 두지 않고 프로젝트 생성 ZIP에만 넣는다 |
| `RunDocument` | 실행 문서: 안쪽 iframe에 넣을 HTML 문자열(CSS·스크립트 인라인, 모듈·이미지 `data:` URL), 스타일을 비운 골격, 경로별 스타일 목록, 빌드 필요 파일·문제 목록 (#39) | 실행용 페이지(opaque origin)가 앱에서 받은 작업 공간 파일로 매번 만든다. 앱 출처에서는 만들지 않는다 |
| `ConsoleEntry` | 콘솔 한 줄: 수준(`log`·`info`·`warn`·`error`), 글자, 실행 번호 (#39) | 실행용 페이지에서 온 신뢰하지 않는 입력. zod 검증 후 텍스트로만 표시. 최근 200줄, 줄당 2,000자. 메모리에만 두고 다시 실행하면 비운다 |
| `WikiDoc` | 앱 내장 wiki 문서 하나(파일명 + 본문)와 연관도 점수 | 앱 번들(`core/wikiSeeds.ts`)에 들어 있는 고정 값. 화면에 보여 주지 않고 컨텍스트 조립에만 쓴다 |
| 조화 규칙 | 기준색 HSL의 H 회전 | 보색 H+180, 유사색 H±30, 3원색 H+120·H+240 |

### 60-30-10 배색 매핑
컬러 키트의 "베이스 2색 + 포인트 1색" 원칙과 맞춘다.

| 비율 | 필드 | 역할 |
| --- | --- | --- |
| 60% | `background` (+ `surface`) | 화면 바탕. `surface`는 바탕에서 파생한 카드·패널 면으로, 비율 계산에서는 바탕에 포함한다 |
| 30% | `primary` | 브랜드 주조색. 헤더·사이드바·큰 면·주요 버튼 |
| 10% | `accent` | CTA·핵심 강조. 작은 면적에만 |
| 비율 밖 | `secondary` | `primary`의 보조 톤. 호버·차트 보조 계열·배지 |
| 비율 밖 | `textPrimary`, `textMuted` | 계산값 (아래 "텍스트 대비 보정") |

### 3색 배색 → 7색 팔레트 확장 규칙
컬러 키트 배색(대부분 3색, 일부 투톤)을 팔레트로 바꿀 때 고정 규칙을 쓴다. AI 프롬프트에도 이 규칙을 명시하고, 결과는 `colorEngine`이 다시 검증·보정한다.

| 팔레트 필드 | 가져오는 곳 |
| --- | --- |
| `background` | 베이스 2색 중 밝은 색 |
| `primary` | 베이스 2색 중 다른 색 |
| `accent` | 포인트 색 (투톤이면 `primary`의 보색 계열로 계산) |
| `secondary` | `primary`의 명도를 바꾼 톤 |
| `surface` | `background`에서 명도를 조금 올린 색 (흰색 가까이) |
| `textPrimary`, `textMuted` | 대비 계산 |

### 텍스트 대비 보정 (`enforceContrast`)
- `textPrimary`: 흰색 `#FFFFFF`과 `#0F172A` 중 배경 대비가 큰 쪽을 쓴다. 그래도 4.5:1 미만이면 `#000000`을 쓴다. 흰색과 순수 검정 중 하나는 어떤 배경에서도 최소 4.58:1이 나오므로 항상 기준을 만족한다.
- `textMuted`: 4.5:1을 적용한다. 모자라면 같은 색상(H)에서 명도(L)만 조정해 기준을 맞춘다.
- 배경색은 바꾸지 않는다.

### 프리뷰·코드 토큰 매핑
이름 규칙: CSS `--pk-<이름>` → SCSS `$pk-<이름>` → Tailwind `--color-brand-<이름>`.

| 팔레트 필드 | CSS 변수 (프리뷰·CSS 출력) | SCSS 변수 | Tailwind v4 `@theme` |
| --- | --- | --- | --- |
| background | `--pk-bg` | `$pk-bg` | `--color-brand-bg` |
| surface | `--pk-surface` | `$pk-surface` | `--color-brand-surface` |
| primary | `--pk-primary` | `$pk-primary` | `--color-brand-primary` |
| secondary | `--pk-secondary` | `$pk-secondary` | `--color-brand-secondary` |
| accent | `--pk-accent` | `$pk-accent` | `--color-brand-accent` |
| textPrimary | `--pk-text` | `$pk-text` | `--color-brand-text` |
| textMuted | `--pk-text-muted` | `$pk-text-muted` | `--color-brand-text-muted` |
| primary 위 글자색 | `--pk-on-primary` | `$pk-on-primary` | `--color-brand-on-primary` |
| accent 위 글자색 | `--pk-on-accent` | `$pk-on-accent` | `--color-brand-on-accent` |

- SCSS 출력에는 변수와 함께 `@mixin apply-palette`(바탕·글자색 적용)를 넣는다.
- Tailwind 출력은 v4 방식(`tailwind.css`의 `@theme`)만 만든다. Tailwind v4부터 CSS 안에서 테마를 정의하는 방식이 기본이기 때문이다. v3용 `tailwind.config.js`는 출력하지 않는다 (#45).

### 앱 내장 Wiki 문서
| 파일 | 내용 | 연관 카테고리 | 원본 |
| --- | --- | --- | --- |
| `wiki/01-color-rules.md` | 60-30-10 배색 비율, "베이스 2색 + 포인트 1색" 원칙, 채도 제어, 다크/라이트 명도 계층 | 공통 | 설계 + 컬러 키트 공통 원칙 |
| `wiki/02-ui-dashboard.md` | SaaS 대시보드 다크/라이트 모드, 데이터 시각화 팔레트, 시맨틱 상태 색(성공·경고·오류) | `dashboard` | 설계 |
| `wiki/03-landing-conversion.md` | 랜딩페이지 히어로 대비, CTA 시인성(전환율)을 높이는 명도 대비·보색 배치 | `landing` | 설계 |
| `wiki/04-poster-typography.md` | 포스터·인쇄물 고대비 배색, 대형 타이포그래피 계층과 여백 균형 | `poster` | 설계 |
| `wiki/05-poster-palettes.md` | 포스터 3색 배색 25가지: 색·HEX·역할, 비율, 핵심 팁, 추천 활용 | `poster` | 컬러 키트 §1·§2 |
| `wiki/06-industry-palettes.md` | 업종별 3색 조합 30가지 (카페·뷰티·패션·플라워·다이닝·주얼리·스테이 등): 색 이름·HEX·어울리는 매장 | 공통 (브랜드·`landing`) | 컬러 키트 §3 |
| `wiki/07-mood-two-tones.md` | 기본 색 42개 HEX + 무드 20개 × 투톤 5개 (스트릿·시크·클래식·캐주얼·감성) | 공통 | 컬러 키트 §4 |
| `wiki/08-design-references.md` | 디자인 레퍼런스 사이트 15곳: 언제 쓰나, 사용법, 검색어 예시, 카테고리별 추천, 검색어 구체화 방법 | 공통 (카테고리별 구분) | 컬러 키트 §5 + 요청 사이트 9곳 |
| `wiki/09-mobile-ui.md` (추가 예정) | 모바일 앱 UI 배색 규칙 | `mobile` | 원본 자료 대기 — 받은 뒤 작성한다 |

- 문서 원본은 앱 저장소의 정적 값(`src/core/wikiSeeds.ts`)으로 앱 번들에 들어간다. 사용자 기기에 쓰거나 사용자 문서를 읽지 않는다 (#35). 원본 자료는 `../references/color-kit.md`다. 01~04는 위 설명과 컬러 키트 공통 원칙으로 작성했다.
- 컨텍스트 예산을 아끼기 위해 내장 문서는 표 정렬 공백을 없애고, 웹 화면에 쓰지 않는 팬톤 유사색 열은 넣지 않는다. 기본 문서 합계 목표는 예산의 80% 이하다. 예산은 모든 공급사·모델 공통 24,000자다.
- `08-design-references.md`는 본문을 `landing`·`dashboard`·`poster`·`mobile` 소제목으로 나눠 어느 카테고리에서든 연관도 점수를 받게 한다. `mobile` 전용 규칙 문서(`09-mobile-ui.md`)는 원본 자료를 받은 뒤 추가한다. 그 전까지는 이 문서의 `mobile` 절(Mobbin, Refero)과 공통 문서를 참조한다.

#### 레퍼런스 사이트 카테고리 배치 (`08-design-references.md`)
| 카테고리 | 사이트 |
| --- | --- |
| `landing` | Land-book, Godly, Refero |
| `dashboard` | Refero, Mobbin(웹) |
| `poster` | SAVEE, Cosmos, Designspiration, It's Nice That |
| `mobile` | Mobbin(iOS), Refero |
| 브랜딩·패키지 (공통) | The Brand Identity, BP&O, The Dieline, Behance, Inspiration Grid, Pentagram, Designboom |

### Wiki 컨텍스트 연관도 점수
설계의 카테고리 점수에 **사용자 키워드 점수**를 더한다. 업종·무드 문서(06·07)는 파일명에 카테고리가 없어서, 키워드 없이는 항상 뒤로 밀리기 때문이다.

| 조건 | 점수 |
| --- | --- |
| 파일명에 카테고리 코드 포함 | +10 (설계) |
| 본문에 카테고리 코드 포함 | +5 (설계) |
| 본문에 사용자 키워드 포함 (키워드마다) | +3 |

- 점수 값은 실제 wiki로 써 보면서 조정한다.
- 점수가 같으면 파일명 순서를 따른다. 예산을 넘으면 점수가 낮은 문서부터 뺀다. 그래서 넘치는 문서가 나오면 그보다 점수가 낮은 문서는 남은 예산에 들어가더라도 넣지 않는다.
- 예산은 `<design_wiki>` 블록 전체(문서 머리말·구분선 포함) 문자 수로 센다.
- 키워드는 AI 채팅에서 마지막으로 검증된 `brief`의 `subject`·`moods`에서 뽑는다 (예: "베이커리 카페", "빈티지"). 첫 요청은 키워드 없이 카테고리 점수만 쓴다. 카테고리는 `brief.category`가 있으면 그것을, 없으면 현재 프리뷰 카테고리를 쓴다. 점수 계산에만 쓰고 따로 저장하지 않는다.
- 기본 문서 합계가 예산의 80% 이하라서 기본 wiki에서는 거의 모든 문서가 들어간다. 키워드 점수는 사용자가 문서를 늘렸을 때 순서를 정하는 역할을 한다.

## 데이터 흐름
```mermaid
flowchart LR
  Input[사용자 입력<br/>조화 규칙 · 채팅 메시지 · 커스텀 프롬프트] --> Mem[메모리<br/>Zustand · 컴포넌트 상태]
  Mem -- "공유 링크 (카테고리 · HEX만)" --> Clip
  Link[공유 링크 주소 해시] -- "검증 후 적용" --> Mem
  Key[API 키 입력] --> Vault[apiKeyVault]
  Vault --> SS[(sessionStorage)]
  Vault -. "기억하기 선택 시<br/>AES-GCM" .-> LS[(localStorage)]
  WikiBundle[앱 내장 wiki 8종<br/>앱 번들] -- 컨텍스트 조립 --> Mem
  Mem -- "프롬프트 + design_wiki" --> LLM[선택한 AI 공급사]
  Vault -- 인증 헤더 --> LLM
  LLM -- "되묻기 · 후보 · 근거 · 레퍼런스 · files[]" --> Mem
  Mem -- "레퍼런스 링크 (새 탭)" --> Ref[레퍼런스 사이트]
  Mem -- "경로 검증 후 묶기" --> Zip[ZIP 내려받기]
  Mem -- 복사 --> Clip[클립보드]
  Mem -- "작업 공간 파일 (postMessage)" --> Run[실행용 iframe<br/>opaque origin · 외부 요청 차단]
  Run -- "console · 오류 · 링크 (검증)" --> Mem
```

| 데이터 | 생성 | 머무는 곳 | 외부 전송 |
| --- | --- | --- | --- |
| 팔레트·카테고리·적용한 팔레트 | 사용자·엔진·AI·공유 링크 | 메모리 (Zustand) | AI 요청 시 카테고리·팔레트 HEX만. 공유 링크에 카테고리·팔레트 HEX만 |
| API 키 | 사용자 입력 | `sessionStorage`, 선택 시 암호화 `localStorage` | 선택한 공급사에만 (헤더) |
| 앱 내장 wiki 본문 | 앱 번들 | 앱 번들 (고정 값) | `<design_wiki>`로 선택한 공급사에만 |
| AI 채팅 대화 (사용자 메시지·AI 응답·`brief`·후보) | 사용자 입력·AI 공급사 | 메모리 (Zustand) | 대화 내역은 매 요청마다 선택한 공급사에만. 공유 링크·로그·브라우저 저장소에 넣지 않는다 |
| 커스텀 프롬프트 (프로젝트 생성 "AI 요청 사항", 500자까지) | 사용자 입력 | 메모리 (생성 창 상태, 창을 닫으면 사라짐) | 프로젝트 생성 요청 때 선택한 공급사에만 (#31) |
| 공유 링크 | 사용자가 [공유 링크 복사] | 클립보드 (이후 사용자가 직접 전달) | 앱은 보내지 않음. 주소 해시는 서버로 전송되지 않는다 |
| 작업 공간 파일 (편집·새 파일·업로드) | 사용자 입력·사용자가 고른 기기 파일 | 메모리 (Zustand) | 보내지 않음. AI 요청에도 넣지 않는다. [작업 공간 ZIP]으로 사용자가 내려받을 때만 밖으로 나간다. 프리뷰 실행을 위해 같은 탭의 실행용 iframe에 넘기지만(브라우저 밖으로 나가지 않음), 그 iframe은 외부 요청을 보낼 수 없다 (#39) |
| 프리뷰 콘솔 | 실행용 iframe | 메모리 (컴포넌트 상태) | 보내지 않음 |
| AI 응답·생성 코드 | AI 공급사 | 메모리 → 내려받는 ZIP | 보내지 않음 |
| 레퍼런스 검색 키워드 | AI 응답 | 메모리 | 앱은 보내지 않음. 사용자가 링크를 열고 직접 검색한다 |

## API 키 보관 (`ApiKeyVault`)
사용자가 고르는 두 가지 보관 모드다.

| 보관 모드 | 저장 위치 | 새로고침 | 탭 종료 | 동작 |
| --- | --- | --- | --- | --- |
| 기본 모드 (권장) | `sessionStorage` | 유지 | 자동 삭제 | 작업 중 실수로 새로고침해도 키가 남고, 탭을 닫으면 지워진다 |
| 내 기기 기억 (선택) | `localStorage` (AES-GCM 암호문) | 유지 | 유지 | "내 기기에 키 기억하기"를 체크했을 때만. Web Crypto API로 암호화해 보관한다 |

암호화 방식 (내 기기 기억):
- 처음 기억할 때 Web Crypto로 AES-GCM 256비트 키를 **추출 불가(non-extractable)** 로 만들고, 이 `CryptoKey` 객체를 같은 출처의 IndexedDB에 둔다. 스크립트로도 키 원문을 꺼낼 수 없다.
- API 키는 매번 새 12바이트 난수 IV로 암호화하고, IV와 암호문만 `localStorage`에 둔다. IndexedDB에는 암호화 키만 있고 API 키는 없다.
- [키 즉시 삭제]: 상단 바에 늘 보인다. 누르면 `sessionStorage`·`localStorage`의 키, IndexedDB의 암호화 키, 메모리의 키를 모두 지운다.
- 한계: 디스크·백업·동기화된 `localStorage`에 평문 키가 남는 것은 막지만, 같은 출처에서 실행되는 스크립트(XSS)가 복호화를 요청하는 것은 막지 못한다. 그래서 CSP·`innerHTML` 금지와 함께, 사용자·AI 코드는 앱 출처가 아닌 opaque origin 샌드박스에서만 실행한다 (ADR 0002, ADR 0010).

## 개인정보 항목
앱은 개인정보를 수집하지 않는다. 아래는 개인정보가 섞일 수 있는 사용자 데이터다 (`../../.claude/rules/privacy.md`).

| 항목 | 저장 위치 | 암호화 | 화면 마스킹 |
| --- | --- | --- | --- |
| AI API 키 | `sessionStorage` / 선택 시 `localStorage`(암호문) + IndexedDB(암호화 키만) | `localStorage`는 AES-GCM 필수(추출 불가 키), `sessionStorage`는 평문 | 마스킹 (예: `sk-...abcd`) |
| 커스텀 프롬프트 | 메모리 | 해당 없음 | 해당 없음 |
| AI 채팅 대화 (가게 이름·지역 등이 섞일 수 있음) | 메모리 | 해당 없음 | 해당 없음 (공유 링크에 넣지 않음) |
| 작업 공간 파일 (편집 내용·업로드한 파일) | 메모리 | 해당 없음 | 해당 없음 (공유 링크·AI 요청에 넣지 않음) |

## 보존·삭제 정책
| 데이터 | 보존 | 삭제 시점 |
| --- | --- | --- |
| API 키 (세션) | 탭이 열려 있는 동안 (새로고침 유지) | 탭·창 종료, [키 즉시 삭제] |
| API 키 (기기 기억) | 사용자가 지울 때까지 (탭을 닫아도 유지) | [키 즉시 삭제] — `localStorage` 암호문과 IndexedDB 암호화 키, 세션·메모리 키를 함께 삭제 |
| AI 응답·생성 결과 | 메모리 | 새로고침, 탭 종료 |
| 작업 공간 파일 | 메모리 | 새로고침, 탭 종료, [처음 상태로], 삭제 |
| 프리뷰 콘솔 | 메모리 | 다시 실행, [지우기], 새로고침 |
| AI 채팅 대화 | 메모리 | 새로고침, 탭 종료, [새 대화] |
| 적용한 팔레트 (AI 후보·공유) | 메모리 | 새로고침, 조화 규칙 변경 |
| 내려받은 ZIP | 사용자 소유 | 앱은 사용자 기기의 파일을 읽거나 지우지 않음 |
| AI 공급사로 보낸 데이터 | 각 공급사 정책을 따름 | 앱에서 제어 불가 |

## 미정·확인 필요
- 없음
