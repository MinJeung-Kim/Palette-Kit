# 데이터 아키텍처

서버 구조 전환(#50, ADR 0011) 이후의 데이터다. **PostgreSQL에 두는 회원·리프레시 토큰·AI 연결·감사 로그**, **브라우저 메모리에만 두는 도메인 객체**(팔레트·대화·작업 공간), **데이터가 머무는 곳과 보존·삭제**를 다룬다.
DB는 API 서버만 읽고 쓴다. AI 서버는 아무것도 저장하지 않는다.

## DB 스키마 (PostgreSQL, Prisma)
```mermaid
erDiagram
  USER ||--o{ REFRESH_TOKEN : has
  USER ||--o{ AI_CONNECTION : owns
  AI_CONNECTION ||--o{ AI_MODEL : offers
  USER |o--o{ AUDIT_LOG : "actor (탈퇴 후 null)"
  USER {
    uuid id PK
    string email UK "소문자로 정규화"
    string passwordHash "bcrypt (솔트 포함)"
    datetime passwordChangedAt
    datetime createdAt
    datetime updatedAt
  }
  REFRESH_TOKEN {
    string tokenHash PK "쿠키 토큰의 SHA-256"
    uuid userId FK "회원 삭제 시 함께 삭제"
    datetime expiresAt "발급 후 7일"
    datetime revokedAt "교체·로그아웃·폐기 시각, nullable"
    datetime createdAt
  }
  AI_CONNECTION {
    uuid id PK
    uuid userId FK "회원 삭제 시 함께 삭제"
    string name "회원이 붙인 이름"
    string kind "anthropic | openai | gemini | openai_compatible"
    string baseUrl "openai_compatible만, https"
    bytes keyCiphertext "AES-256-GCM"
    bytes keyIv "12바이트, 암호화마다 새로"
    bytes keyAuthTag
    int keyVersion "마스터 키 버전"
    string keyHint "마스킹 표시용 (예: sk-...abcd)"
    string defaultModelId "AI_MODEL.modelId"
    boolean isDefault "회원당 하나"
    datetime modelsFetchedAt
    datetime createdAt
    datetime updatedAt
  }
  AI_MODEL {
    uuid id PK
    uuid connectionId FK "연결 삭제 시 함께 삭제"
    string modelId "공급사 모델 ID"
    string label "표시 이름 (없으면 modelId)"
    string source "fetched | manual"
    boolean enabled "회원이 쓸 모델로 체크"
  }
  AUDIT_LOG {
    bigint id PK
    uuid userId FK "nullable, 회원 삭제 시 null"
    string event "아래 이벤트 목록"
    uuid targetId "연결 id 등, nullable"
    string ipPrefix "IPv4 /24 · IPv6 /48만"
    datetime createdAt
  }
```

| 테이블 | 제약·규칙 |
| --- | --- |
| `User` | `email` 유일(앞뒤 공백 제거·소문자 정규화, 254자 이하). 비밀번호 원문은 어디에도 남기지 않는다. 비밀번호 12자 이상·UTF-8 72바이트 이하(bcrypt 상한) |
| `RefreshToken` | AuthBase 저장소 계약(`RefreshTokenRepository`)의 Prisma 구현. 쿠키에는 256비트 난수 원문, DB에는 SHA-256 해시만. `revoke`는 `UPDATE ... WHERE tokenHash = ? AND revokedAt IS NULL`로 원자적으로 한 번만 성공해야 한다(재사용 탐지). 로그아웃은 그 토큰을, 재사용 탐지는 그 회원의 모든 토큰을 폐기(`revokedAt`)한다. 비밀번호 변경·탈퇴는 그 회원의 토큰 행을 지운다(`deleteAllForUser`): 폐기로 남기면 다른 기기의 리프레시가 재사용 탐지로 잡혀 방금 발급한 새 토큰까지 폐기되기 때문이다. 해시 칸은 `VARCHAR(64)`(고정 길이 `CHAR`의 공백 채움을 피한다). 만료·폐기된 행은 주기적으로 지운다 |
| `AiConnection` | 키는 암호문·IV·인증 태그로만 둔다. 마스터 키는 환경 변수(`KEY_ENCRYPTION_KEY`, 버전별)에 있고 DB에 두지 않는다. `baseUrl`은 `openai_compatible`일 때만 있고 https여야 하며 저장·사용 때마다 SSRF 검사를 한다. `(userId, name)` 유일. 회원당 `isDefault`는 하나(부분 유일 인덱스) |
| `AiModel` | `(connectionId, modelId)` 유일. `modelId`는 형식 검사(영문·숫자·`.`·`_`·`-`·`:`·`/`, 200자 이하) 후 저장. 목록 새로고침 때 `fetched`는 다시 맞추고 `manual`은 남긴다 |
| `AuditLog` | 추가만 한다(수정·삭제 API 없음). 키·비밀번호·토큰·프롬프트·AI 응답을 넣지 않는다. 접속 정보는 IP 앞부분(`ipPrefix`)만, User-Agent는 남기지 않는다. 1년 보관 |

감사 로그 이벤트: `signup`, `login.success`, `login.failure`(입력한 이메일의 해시만, 회원 id 없음), `logout`, `token.reuse`(리프레시 재사용 탐지), `password.change`, `account.delete`, `connection.create`, `connection.update`(이름·모델·기본값), `connection.key.replace`, `connection.delete`.

## 브라우저 도메인 모델
아래는 브라우저 메모리에만 있는 객체 관계다 (DB 테이블이 아니다). 에이전트 응답 형식은 `packages/contracts`의 zod 스키마로 웹·API가 공유한다.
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
type ConnectionKind = 'anthropic' | 'openai' | 'gemini' | 'openai_compatible';
type HarmonyRule = 'complementary' | 'analogous' | 'triadic';
```

## 엔티티 설명
| 엔티티 | 설명 | 주요 제약 |
| --- | --- | --- |
| `ColorPalette` | 팔레트 색 7개. 프리뷰·코드 변환·스캐폴딩의 입력 | 모든 색은 `#RRGGBB` HEX로 검증. `textPrimary`·`textMuted`는 배경 대비 4.5:1 이상 (아래 "텍스트 대비 보정"). AI가 준 값은 zod 검증 후 사용 |
| `ChatSession` | AI 채팅 한 번의 대화: 메시지 목록, 응답 대기 중 받은 글자 수 | 메모리(스토어)에만 둔다. 새로고침·[새 대화] 시 지운다. 사용자 메시지 1,000자, 20턴. 마지막 `brief`·연속 되묻기 횟수·사용자 메시지 수는 메시지 목록에서 계산하고 저장하지 않는다 (`store/chatSelectors.ts`) |
| `ChatMessage` | 대화 메시지 하나. `template`(앱 질문 템플릿), `user`, `assistant`(되묻기·후보 추천), `notice`(에러·중지·로그인·연결 안내) | AI가 준 글은 검증 후 React 텍스트로만 표시. `template`·`notice`는 AI에 보내지 않는다 |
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
| `WikiDoc` | 앱 내장 wiki 문서 하나(파일명 + 본문)와 연관도 점수 | `packages/wiki`의 고정 문서. AI 서버가 읽어 컨텍스트를 조립한다. 화면에 보여 주지 않는다 |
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

- 문서 원본은 저장소의 Markdown 파일(`packages/wiki/`)이고 AI 서버 배포본에 들어간다. 웹 번들에는 넣지 않는다. 사용자 기기에 쓰거나 사용자 문서를 읽지 않는다 (#35, #50). 원본 자료는 `../references/color-kit.md`다. 01~04는 위 설명과 컬러 키트 공통 원칙으로 작성했다.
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
- 키워드는 에이전트 팔레트 대화에서 마지막으로 검증된 `brief`의 `subject`·`moods`에서, 프로젝트 생성에서는 요청 사항의 낱말에서 뽑는다 (예: "베이커리 카페", "빈티지"). 조립은 AI 서버가 한다. 첫 요청은 키워드 없이 카테고리 점수만 쓴다. 카테고리는 `brief.category`가 있으면 그것을, 없으면 현재 프리뷰 카테고리를 쓴다. 점수 계산에만 쓰고 따로 저장하지 않는다.
- 기본 문서 합계가 예산의 80% 이하라서 기본 wiki에서는 거의 모든 문서가 들어간다. 키워드 점수는 사용자가 문서를 늘렸을 때 순서를 정하는 역할을 한다.

## 데이터 흐름
```mermaid
flowchart LR
  Input[사용자 입력<br/>조화 규칙 · 채팅 메시지 · 요청 사항] --> Mem[브라우저 메모리<br/>Zustand · 컴포넌트 상태]
  Mem -- "공유 링크 (카테고리 · HEX만)" --> Clip[클립보드]
  Link[공유 링크 주소 해시] -- "검증 후 적용" --> Mem
  Cred[이메일 · 비밀번호] -- "HTTPS + 본문 전송 암호화" --> API[API 서버]
  Key[AI 키 입력] -- "HTTPS (한 번만)" --> API
  API -- "bcrypt 해시 · 키 암호문 · 리프레시 토큰 해시 · 감사 로그" --> DB[(PostgreSQL)]
  Mem -- "대화 · 카테고리 · 팔레트 HEX · 요청 사항 (요청마다)" --> API
  API -- "복호화한 키 · 모델 · 입력 (내부망)" --> AIS[AI 서버<br/>저장 없음]
  Wiki[앱 내장 wiki 8종] --> AIS
  AIS -- "프롬프트 + design_wiki" --> LLM[회원이 등록한 AI 공급사]
  LLM -- "되묻기 · 후보 · files[]" --> AIS
  AIS -- "검증한 결과 (SSE)" --> API
  API -- "SSE 중계 · 생성 파일 경로 검증" --> Mem
  Mem -- "레퍼런스 링크 (새 탭)" --> Ref[레퍼런스 사이트]
  Mem -- "정적 템플릿 + AI 파일" --> Zip[ZIP 내려받기]
  Mem -- "작업 공간 파일 (postMessage)" --> Run[실행용 iframe<br/>opaque origin · 외부 요청 차단]
  Run -- "console · 오류 · 링크 (검증)" --> Mem
```

| 데이터 | 생성 | 머무는 곳 | 외부 전송 |
| --- | --- | --- | --- |
| 이메일 | 가입 | DB `User` | 없음 |
| 비밀번호 | 가입·로그인·변경 | DB에는 bcrypt 해시만. 전송 본문은 2차 암호화되어 프록시·로그에 평문으로 남지 않고, 원문은 요청 처리 중 서버 메모리에만 | 없음 |
| 액세스·리프레시 토큰 | 로그인·재발급 | 액세스: 웹 메모리(새로고침하면 리프레시로 다시 받음). 리프레시: httpOnly 쿠키 · DB(해시만) | 없음 |
| AI 키 | 회원 입력 | DB 암호문. 요청 처리 중 API·AI 서버 메모리에만 원문 | 그 연결의 공급사에만 (헤더). 브라우저로 다시 보내지 않는다 |
| AI 연결 설정 (이름·종류·주소·모델) | 회원 입력·공급사 모델 목록 | DB | 연결 테스트·모델 목록 조회 때 그 공급사에만 |
| 감사 로그 | API 서버 | DB | 없음 |
| 팔레트·카테고리·적용한 팔레트 | 사용자·엔진·AI·공유 링크 | 브라우저 메모리 | 에이전트 요청 때 카테고리·팔레트 HEX만 서버를 거쳐 공급사로. 공유 링크에 카테고리·HEX만 |
| 앱 내장 wiki 본문 | 저장소(`packages/wiki`) | AI 서버 배포본 | `<design_wiki>`로 그 요청의 공급사에만 |
| AI 채팅 대화 (메시지·`brief`·후보) | 사용자·AI | 브라우저 메모리 | 요청마다 API → AI 서버 → 공급사. 서버는 저장·로그하지 않는다 |
| 요청 사항 (프로젝트 생성, 500자) | 사용자 | 생성 창 상태 | 생성 요청 때만 위와 같은 경로. 저장·로그하지 않는다 |
| 작업 공간 파일 | 사용자 | 브라우저 메모리 | 서버로 보내지 않는다. 같은 탭의 실행용 iframe에만 넘긴다 (#39) |
| 프리뷰 콘솔 | 실행용 iframe | 브라우저 메모리 | 보내지 않음 |
| AI 응답·생성 코드 | 공급사 | 서버는 중계만, 브라우저 메모리 → ZIP | 보내지 않음 |

## AI 키 보관 (서버)
- 회원이 키를 넣으면 API 서버가 공급사에 확인 요청을 한 번 보내고, 성공하면 AES-256-GCM으로 암호화해 저장한다. 암호화마다 새 12바이트 IV를 쓰고, 인증 태그와 마스터 키 버전을 함께 둔다.
- 마스터 키는 환경 변수에만 있다(로컬은 `.env`, 커밋 금지). 배포 때 KMS 봉투 암호화로 옮기는 것을 검토한다. 마스터 키를 바꾸면 `keyVersion`으로 옛 암호문을 읽고 새 키로 다시 암호화한다.
- 키 원문은 에이전트 요청을 처리하는 동안 API 서버가 복호화해 AI 서버 요청 본문에 넣는다. 두 서버 모두 키를 로그·오류 메시지·응답에 넣지 않는다 (로그 필드 가리기).
- 브라우저에는 `keyHint`(앞 3자 + 뒤 4자)만 보낸다. 키를 다시 보여 주는 API는 없다. 바꾸기·삭제만 있다.
- 한계: 서버(API·AI)가 뚫리면 마스터 키와 암호문을 함께 얻을 수 있다. 그래서 회원에게 "이 앱 전용 키를 만들고 공급사 콘솔에서 사용 한도를 걸어 두라"고 계속 안내한다.

## 개인정보 항목
`../../.claude/rules/privacy.md`의 범위(하네스 동기화에서 서버 기준으로 고친다).

| 항목 | 저장 위치 | 암호화·해시 | 화면 표시 |
| --- | --- | --- | --- |
| 이메일 | DB `User` | 없음 (조회·유일 검사 필요). 디스크·백업 암호화는 배포 때 정한다 | 계정 메뉴에 본인에게만 |
| 비밀번호 | DB | bcrypt 해시만 | 표시 안 함 |
| 리프레시 토큰 | 쿠키 · DB | DB는 SHA-256 해시 | 표시 안 함 |
| AI 키 | DB | AES-256-GCM | 마스킹 (예: `sk-...abcd`) |
| 감사 로그 접속 정보 | DB | IP 앞부분만 (IPv4 /24, IPv6 /48) | 표시 안 함 (회원 화면 없음) |
| 로그인 실패한 이메일 | 감사 로그 | SHA-256 해시만 (원문 없음) | 표시 안 함 |
| AI 채팅 대화·요청 사항 (가게 이름·지역 등이 섞일 수 있음) | 브라우저 메모리 (서버는 지나가기만) | 해당 없음 | 저장·로그하지 않음 |
| 작업 공간 파일 | 브라우저 메모리 | 해당 없음 | 서버로 보내지 않음 |

## 보존·삭제 정책
| 데이터 | 보존 | 삭제 시점 |
| --- | --- | --- |
| 회원 (`User`) | 탈퇴할 때까지 | [회원 탈퇴] — 비밀번호 재확인 후 즉시 삭제 |
| 리프레시 토큰 | 발급 후 7일 (쓸 때마다 새 토큰) | 교체, 로그아웃, 재사용 탐지(모두 폐기), 비밀번호 변경·탈퇴(모두 삭제). 만료·폐기된 행은 주기적으로 지운다 |
| AI 연결·키 암호문·모델 | 회원이 지울 때까지 | 연결 삭제, 탈퇴 |
| 감사 로그 | 1년 | 보존 기간이 지나면 주기적으로 지운다. 탈퇴하면 `userId`를 null로 바꾸고 남긴다 |
| AI 채팅 대화 | 브라우저 메모리 | 새로고침, 탭 종료, [새 대화]. 서버에는 남지 않는다 |
| 요청 사항·AI 응답·생성 결과 | 브라우저 메모리 | 창 닫기, 새로고침 |
| 작업 공간 파일·콘솔·적용한 팔레트 | 브라우저 메모리 | 지금과 같다 |
| 내려받은 ZIP | 사용자 소유 | 앱은 사용자 기기의 파일을 읽거나 지우지 않음 |
| AI 공급사로 보낸 데이터 | 각 공급사 정책을 따름 | 앱에서 제어 불가 |
| 서버 애플리케이션 로그 | `미정` (배포 때) | 키·비밀번호·쿠키·프롬프트·응답 본문은 처음부터 남기지 않는다 |

## 미정·확인 필요
- 미정: 서버 로그 보존 기간, DB 백업·디스크 암호화 — 배포 방식을 정할 때
