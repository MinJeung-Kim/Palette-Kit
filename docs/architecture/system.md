# 시스템 아키텍처

PaletteKit은 백엔드 서버·DB 없이 **브라우저가 연산, 로컬 파일 입출력, AI 호출을 모두 담당**하는 무상태 클라이언트 앱이다. AWS는 정적 번들을 HTTPS로 배포하는 역할만 한다.

## 구성도
```mermaid
flowchart TB
  subgraph AWS["AWS (정적 호스팅)"]
    R53[Route 53] --> CF[CloudFront<br/>HTTPS · ACM · CSP]
    CF --> S3[(S3 Private<br/>OAC)]
  end

  subgraph Browser["사용자 브라우저 (React + TypeScript)"]
    UI[UI 컴포넌트<br/>AppHeader · PaletteBar · Sidebar · CodeEditors · PreviewCanvas · ScaffoldModal]
    Store[Zustand 스토어]
    Color[colorEngine<br/>조화 규칙 · WCAG 보정]
    Exporter[codeExporter<br/>CSS · SCSS · Tailwind]
    Wiki[wikiRagEngine<br/>시딩 · 스캔 · 컨텍스트 조립]
    FS[fsWriter<br/>File System Access · ZIP 폴백]
    Vault[apiKeyVault<br/>sessionStorage · AES-GCM]
    AI[AI 어댑터<br/>Claude · OpenAI · Gemini]
  end

  subgraph Local["사용자 로컬 PC"]
    WikiDir[wiki/*.md<br/>디자인 규칙]
    OutDir[생성 프로젝트<br/>src/ 등]
  end

  subgraph LLM["사용자 선택 AI 공급사"]
    Anthropic[Anthropic]
    OpenAI[OpenAI]
    Gemini[Google Gemini]
  end

  CF -- "1. 정적 번들 로드" --> UI
  Wiki -- "2. wiki 읽기 · 시딩" --> WikiDir
  AI -- "3. 컨텍스트 + 프롬프트" --> LLM
  LLM -- "4. JSON 팔레트 · 코드 (SSE)" --> AI
  FS -- "5. 생성 파일 쓰기" --> OutDir
  Vault --> AI
```

## 구성 요소
| 구성 요소 | 역할 | 기술 |
| --- | --- | --- |
| UI 컴포넌트 | 편집기형 작업 공간(아래 "화면 배치"): 앱 헤더, 팔레트 바(공유 링크 복사 포함), 레일·사이드바(파일 트리 / AI 채팅), HTML·스타일 편집기, 프리뷰, 모달, 인앱 브라우저 안내 배너 | React, CSS Module + SCSS |
| 스토어 | 기준색·조화 규칙, 적용한 팔레트(AI 후보·공유 링크), 카테고리, 폴더 연결 상태, 키 설정 여부, AI 채팅 대화·진행 상태, 생성 진행 상태 | Zustand |
| 채팅 프롬프트 조립 | 시스템 프롬프트, 대화 내역(검증된 값 재직렬화), `<design_wiki>`·`<studio>` 블록, 되묻기 상한 표시(`<must_recommend/>`)를 공급사 중립 메시지 목록으로 조립 | TypeScript (순수 함수, `core/`) |
| 공유 링크 | 카테고리·팔레트 7색을 주소 해시로 만들고 읽기 (프리뷰 새 탭과 같은 해시 형식·검증, `core/previewState.ts` 재사용) | TypeScript (순수 함수, zod) |
| colorEngine | HSL 조화 규칙으로 팔레트 산출(`generateMathPalette`), 상대 휘도 계산, 텍스트 색 WCAG 보정(`enforceContrast`: 흰색·`#0F172A` 중 큰 쪽 → 미달이면 `#000000`, `textMuted`는 명도 조정. `data.md`) | TypeScript (순수 함수) |
| codeExporter | 팔레트를 CSS Variables / SCSS Tokens / Tailwind config 문자열로 변환 | TypeScript (순수 함수) |
| wikiRagEngine | `wiki/` 기본 문서 8종 시딩(`seedDefaultWiki`), `.md` 스캔, 카테고리·키워드 연관도 정렬, 문자 수 예산 내 `<design_wiki>` 조립(`buildWikiContext`), 컨텍스트에 들어간 파일명·레퍼런스 호스트 목록 반환 | File System Access API |
| 추천 검증 | AI 후보마다 `sources`·`references`를 이번 컨텍스트의 파일명·호스트 목록과 대조해 걸러냄 | TypeScript (순수 함수, `core/`) |
| fsWriter | 디렉토리 재귀 생성·파일 쓰기, 경로 검증, 미지원 브라우저 ZIP 폴백 | File System Access API, JSZip |
| templates | `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html` 정적 보일러플레이트, ZIP용 `setup.sh`/`setup.bat` | TypeScript |
| apiKeyVault | 키 저장(기본 sessionStorage, "내 기기 기억" 시 AES-GCM 암호문을 localStorage에, 추출 불가 암호화 키를 IndexedDB에)·조회·즉시 삭제 (`data.md` "API 키 보관") | Web Storage, Web Crypto API, IndexedDB |
| AI 어댑터 | 공급사별 호출을 공통 인터페이스로 통일, SSE 스트리밍 수신, 안전 JSON 추출 | fetch, zod |
| 정적 호스팅 | 번들 배포, HTTPS, CSP 헤더, SPA 라우팅 | S3, CloudFront, ACM, Route 53 |

## 화면 배치
CodePen 편집기형 작업 공간이다. 제어 항목은 좁은 세로 패널 대신 헤더 아래 팔레트 바에 가로로 펼치고, 편집기와 프리뷰가 화면 폭 대부분을 쓴다.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ 앱 헤더: 로고 · 프로젝트명 · API 키 · [프로젝트 생성]                                        │
├──────────────────────────────────────────────────────────────────────────────┤
│ 팔레트 바: [출처 표시] · 기준색 · 조화 규칙 · 스와치 7색 · [🔗 공유 링크 복사]               │
├────┬──────────────┬─────────────────────────────┬─────────────────────────────┤
│레일│ 사이드바     │ HTML 편집기                 │ 프리뷰 (브라우저형)         │
│Files│ 파일 트리    │ preview/<카테고리>.html     │ Preview: /<카테고리>        │
│ AI │  wiki/ 8종   │ 또는 트리에서 연 wiki 문서  │ --pk-* 변수로 실시간 반영   │
│    │  src/        ├─────────────────────────────┤ [카테고리 ▾] [화면 폭 ▾]    │
│    │  출력 파일   │ 스타일 편집기               │                             │
│    │ ── 또는 ──   │ [tokens.css|_palette.scss|  │                             │
│    │ AI 채팅      │  tailwind.config.js] · 복사 │ 본문 대비 n:1 · WCAG        │
│    │  대화·후보   │                             │                             │
│    │  [입력란]    │                             │                             │
│    │ ──────────── │                             │                             │
│    │ [폴더 연결]  │                             │                             │
└────┴──────────────┴─────────────────────────────┴─────────────────────────────┘
```

- 팔레트 바: 생성 모드 전환은 없다. 맨 앞의 출처 표시는 지금 팔레트가 어디서 왔는지 보여 준다: "색채학 조화" / "AI 추천 · <후보 이름>" / "공유받은 팔레트". AI 추천·공유 팔레트일 때는 [색채학으로 돌아가기]가 함께 보이고, 기준색·조화 규칙을 바꿔도 색채학 팔레트로 돌아간다. [🔗 공유 링크 복사]는 늘 보이며 키·폴더 없이 동작한다.

- 기준색 선택: 팔레트 바의 기준색 입력란이나 옆 색 칩을 누르면(키보드는 Alt+↓) 색상 팝업이 열린다. 팝업에는 현재 색 미리보기·HEX, 시스템 색 선택기, 컬러 키트 기본 색 42개 그리드가 있고, 고르면 바로 팔레트·프리뷰·코드에 반영된다. 바깥 클릭·Esc로 닫힌다 (브라우저 `popover`). 기본 색 42개는 앱에 내장하므로 키·폴더 없이(P0) 쓸 수 있다.
- 프리뷰는 브라우저처럼 동작한다 (앱이 그리는 와이어프레임만 보여 준다. AI 생성 코드는 실행하지 않는다).
  - 주소 표시줄(`Preview: /<카테고리>`), 뒤로·앞으로(카테고리 이동 기록), 새로고침(프리뷰만 다시 그림)
  - 카테고리 선택: 주소 표시줄 오른쪽 선택 상자(랜딩페이지·대시보드·포스터·모바일 앱). 새 탭 프리뷰는 작업 공간의 카테고리를 따라가므로 이 선택 상자가 없다
  - 화면 폭 전환: 카테고리 옆 선택 상자로 모바일 375px / 태블릿 768px / 데스크톱 전체 폭. 폭이 좁으면 와이어프레임 칸을 한 줄로 쌓는다 (container query)
  - 새 탭으로 열기: 같은 앱을 `?view=preview` 주소로 열어 프리뷰 전용 화면만 그리고, 같은 출처의 `BroadcastChannel`로 팔레트·카테고리 변경을 실시간 반영한다. 처음 상태는 주소 해시(카테고리·색 HEX만)로 넘기며, 해시와 메시지는 zod로 검증한 값만 쓴다
  - 전체 화면 (Fullscreen API)
  - CodePen처럼 AI가 만든 프로젝트 코드를 실행하는 프리뷰(별도 출처 샌드박스, 브라우저 빌드)는 이번 범위가 아니다. 필요해지면 보안 규칙 변경을 포함해 별도 이슈·ADR로 설계한다.
- 레일: 사이드바를 "파일"과 "AI 채팅"으로 전환한다. 펼쳐진 사이드바의 버튼을 한 번 더 누르면 사이드바를 접어 레일만 남기고(사이드바 분할 바도 숨김), 다시 누르면 편다. 접힘 상태는 저장하지 않는다.
- 폴더 연결: 사이드바 하단에 고정한다. 연결 전에는 [로컬 폴더 연결] 버튼, 연결 후에는 폴더명(경로 아님)과 [연결 해제]를 보여 준다. 파일 트리가 길어져도 트리만 스크롤된다.
- 파일 트리: 연결한 폴더의 `wiki/`·`src/`와 앱이 만드는 출력 파일(카테고리 HTML, 스타일 3종)을 보여 준다. 파일을 누르면 편집기에서 연다 (wiki 문서·HTML은 위, 스타일 파일은 아래). VS Code 탐색기처럼 폴더(`wiki`, `preview`)는 펼침 화살표·폴더 아이콘이 붙은 노드로 보이고, 누르면 하위 파일을 접고 편다. 하위 파일은 한 단계 들여 쓰고 들여쓰기 안내선을 긋는다.
- 편집기: 읽기 전용 코드 뷰어다 (확정). 코드 편집과 프리뷰 반영은 하지 않는다. 편집 기능은 편집기 라이브러리 추가와 사용자 코드 실행 금지 규칙 충돌 때문에 범위에서 뺐다.
- 편집기 탭: 파일을 열면 탭이 생기고, 탭 이름 오른쪽 X(또는 가운데 버튼 클릭)로 닫는다. 위 편집기는 HTML·wiki 문서를 여러 탭으로 연다. 활성 탭을 닫으면 오른쪽(없으면 왼쪽) 탭이 활성화되고, 모두 닫으면 "열린 파일이 없습니다" 안내를 보여 준다. 아래 편집기가 비면 복사 버튼을 비활성화한다.
- AI 채팅 패널: 위에서부터 패널 머리(공급사·모델, [새 대화]), 상태 안내(키 없음 / 폴더 미연결), 대화 목록, 입력란.
  - 대화 목록은 `role="log"`로 새 메시지를 보조 기술에 알린다. 첫 메시지는 앱의 질문 템플릿이고 [템플릿 넣기] 버튼이 붙는다.
  - 후보 추천 메시지는 후보 카드 2~3장을 세로로 쌓는다. 카드: 이름, 한 줄 요약, 스와치 7색(색 칩 + 역할·HEX 글자), [적용], [근거 보기] 펼침(추천 근거, 참고한 배색 사례 — 누르면 해당 wiki 문서를 위 편집기에서 연다, 레퍼런스 사이트 링크·검색어 복사). 적용한 카드에는 "적용됨"을 표시한다.
  - 입력란: 여러 줄 입력. Enter 보내기, Shift+Enter 줄바꿈 (한글 조합 중 Enter는 보내지 않는다). 응답을 기다리는 동안 [보내기] 대신 [중지]를 보여 준다. 남은 글자 수를 표시한다.
  - 에러는 대화 안에 안내 메시지로 넣고 [다시 시도]를 붙인다. 401은 키 설정 창도 연다.
  - 레일을 오가거나 사이드바를 접어도 대화는 유지한다 (DOM에서 빼지 않고 숨긴다).
- 너비 조절: 사이드바↔편집기, 편집기↔프리뷰 경계의 분할 바를 끌어 너비를 바꾼다. 범위는 사이드바 200~420px, 편집기 320~900px이고, 프리뷰는 항상 최소 360px을 남긴다. 위·아래 편집기 경계의 가로 분할 바로 높이도 바꾼다. 두 편집기 모두 최소 120px이고, 위 편집기 최대 높이는 (편집기 영역 높이 − 분할 바 − 아래 최소 120px)이다. 키보드(세로 바 ←/→, 가로 바 ↑/↓, 16px · Shift 64px, Home/End 최소·최대)로도 조절하고, 더블클릭하면 기본 크기로 돌아간다. 조절한 크기는 `localStorage`에 화면 설정(개인정보 아님)으로 저장해 새로고침 후에도 유지한다. 분할 바는 `role="separator"`로 현재·최소·최대 값을 보조 기술에 알린다.
- 좁은 화면(약 1180px 미만)에서는 편집기와 프리뷰를 아래로 쌓고 분할 바를 숨긴다.
- 화면 사이 이동과 카테고리·사이드바 전환에는 View Transition을 쓰고, 동작 줄이기 설정을 따른다.

## 모듈 경계
- `core/`(colorEngine, codeExporter, wikiRagEngine, fsWriter, templates, apiKeyVault)는 React를 모르는 순수 모듈이다.
- `adapters/`는 AI 공급사 호출만 담당한다. 공급사 엔드포인트·헤더·응답 형식 차이는 어댑터 밖으로 새지 않는다.
- `core`와 `adapters`는 서로 직접 의존하지 않는다. "Wiki 컨텍스트 조립 → AI 호출 → 응답 검증 → 파일 쓰기" 흐름은 `hooks/`에서 조합한다.
- 의존 방향: `components` → `hooks` → `store`·`core`·`adapters` → `lib`·`types`.
- `components/shared/`는 화면 영역 폴더·스토어·훅·어댑터·엔진·도메인 타입을 import하지 않는다. 필요한 값은 props로 받는다 (ESLint로 강제).
- 폴더 밖 import는 `@/` 별칭(`src/`)을 쓰고 `../`를 쓰지 않는다 (ESLint로 강제).
- API 키는 `apiKeyVault`만 보관한다. 스토어에는 "설정됨" 여부만 둔다.
- 상세 규칙: `../../.claude/rules/frontend.md`의 "디렉토리"

## 코드 구조
하네스 기본값(Feature-based)과 달리 설계의 계층 구조를 쓴다. 이유는 `tech-stack.md`의 "규칙과 다른 선택".
```text
palettekit/
├── index.html
├── package.json
├── vite.config.ts
└── src/
    ├── types/
    │   ├── palettekit.ts          # 전역 도메인 타입
    │   └── style.ts               # CssVariableStyle (--* 키를 허용하는 style 타입)
    ├── store/
    │   └── useStudioStore.ts      # Zustand 상태
    ├── core/
    │   ├── colorEngine.ts         # 색채학 알고리즘 + WCAG 보정
    │   ├── wikiRagEngine.ts       # wiki/ 시딩·스캔·컨텍스트 조립
    │   ├── codeExporter.ts        # CSS / SCSS / Tailwind 변환
    │   ├── fsWriter.ts            # File System Access 쓰기 + ZIP 폴백
    │   ├── templates.ts           # 정적 보일러플레이트
    │   ├── apiKeyVault.ts         # 키 저장소
    │   ├── chatPrompt.ts          # AI 채팅 메시지 목록 조립
    │   ├── recommendationFilter.ts # 후보의 sources·references 대조
    │   └── previewState.ts        # 프리뷰 새 탭·공유 링크 해시 형식과 검증
    ├── adapters/
    │   ├── aiAdapter.ts           # 공통 인터페이스 + 안전 JSON 파서
    │   ├── claudeAdapter.ts
    │   ├── openaiAdapter.ts
    │   └── geminiAdapter.ts
    ├── hooks/                     # core·adapters·store를 엮는 훅
    ├── lib/                       # fetch/SSE 클라이언트, JSZip 등 라이브러리 래퍼
    ├── components/                # 공용 UI(shared) + "화면 배치"의 영역별 묶음
    │   ├── shared/                # 화면 영역을 모르는 공용 UI: Button, IconButton, TextInput, Select,
    │   │                          #   SegmentedControl, Splitter, TreeFolder, FileIcon, Toast(짧은 안내)
    │   ├── layout/                # 앱 골격: Workspace(영역 배치·분할 바), InAppBrowserBanner
    │   ├── header/                # AppHeader, API 키 상태·설정 창·연결 테스트, ScaffoldModal(프로젝트 생성)
    │   ├── palette/               # PaletteBar, 기준색 입력·색상 팝업, 스와치, 공유 링크 복사
    │   ├── side-panel/            # 아이콘 레일·사이드바, 파일 트리(wiki·출력 파일), 폴더 연결,
    │   │                          #   AiChat(대화 목록·입력란), CandidateCard(후보 카드)
    │   ├── editor/                # CodeEditors(위·아래 편집기), EditorPane(탭), CodeView, 파일 정보
    │   └── preview/               # 브라우저형 프리뷰: 패널·도구 막대, PreviewStage(4종 와이어프레임,
    │                              #   CSS 변수 주입), 새 탭 프리뷰 화면
    └── styles/
        ├── _variables.scss        # Studio UI 디자인 토큰
        ├── _mixins.scss
        └── global.scss
```

사용자 로컬 작업 폴더 (앱 저장소가 아님):
```text
my-palettekit-workspace/
├── wiki/        # 디자인 규칙 문서 (최초 연결 시 기본 8종 시딩, 사용자 편집 가능)
└── src/         # 생성된 프로토타입 코드
```

## 주요 요청 흐름

### 1. 로컬 폴더 연결과 Wiki 시딩
```mermaid
sequenceDiagram
  actor U as 사용자
  participant UI as Header
  participant W as wikiRagEngine
  participant FS as 로컬 폴더
  U->>UI: [로컬 폴더 연결] 클릭
  UI->>FS: showDirectoryPicker({ mode: 'readwrite' })
  alt 미지원 브라우저
    UI-->>U: ZIP 폴백 모드 안내
  else SecurityError (시스템 루트 등)
    UI-->>U: "새 하위 폴더를 만들어 선택해 주세요"
  else 성공
    FS-->>UI: DirectoryHandle
    UI->>W: 시딩 확인(handle)
    W->>FS: getDirectoryHandle('wiki')
    alt wiki/ 없음
      W->>FS: wiki/ 생성 + 기본 문서 8종 쓰기
    end
    UI-->>U: 연결됨 표시
  end
```

### 2. AI 채팅 팔레트 추천
```mermaid
sequenceDiagram
  actor U as 사용자
  participant H as 채팅 훅
  participant W as wikiRagEngine
  participant Q as chatPrompt
  participant V as apiKeyVault
  participant A as AI 어댑터
  participant P as AI 공급사
  participant C as colorEngine
  Note over U,H: 첫 메시지는 앱의 질문 템플릿 (AI 호출 없음)
  U->>H: 자연어 메시지 보내기
  H->>W: buildWikiContext(wikiDocs, category, brief 키워드)
  W-->>H: design_wiki 블록 + 포함 파일명 + 레퍼런스 호스트 목록
  H->>Q: 대화 내역 + design_wiki + studio(카테고리·팔레트) + 되묻기 횟수
  Q-->>H: 시스템 프롬프트 + 메시지 목록
  H->>V: 선택 공급사 키 조회
  H->>A: 채팅 요청(메시지 목록, 키, AbortSignal)
  A->>P: HTTPS 직접 호출 (stream)
  P-->>A: SSE 청크
  A-->>H: 받은 글자 수 (진행 표시)
  A->>A: JSON 추출 → zod 검증 (question | recommendation)
  alt 401 / 429 / 검증 실패 / 중지
    A-->>H: 에러 종류
    H-->>U: 채팅 안 안내 + [다시 시도] (401은 키 설정 창)
  else question
    A-->>H: 질문 + brief
    H-->>U: AI 질문 표시 (되묻기 횟수 +1)
  else recommendation
    A-->>H: 후보 2~3개 + brief
    H->>H: 후보마다 sources·references를 파일명·호스트 목록과 대조해 거르기
    H-->>U: 후보 카드 표시
    U->>H: 후보 [적용]
    H->>C: 텍스트 색 WCAG 보정
    C-->>H: 보정된 팔레트
    H-->>U: 스토어 갱신 → 프리뷰·코드 반영 (brief 카테고리로 이동), 팔레트 바 "AI 추천 · 이름"
  end
  opt 레퍼런스 링크 클릭
    U->>U: 새 탭으로 사이트 열기 (noopener), 검색 키워드 복사
  end
```

### 3. 팔레트 공유 링크
```mermaid
sequenceDiagram
  actor A as 보내는 사람
  participant S as Studio (보내는 탭)
  participant PS as previewState
  actor B as 받는 사람
  participant R as Studio (받는 탭)
  A->>S: [공유 링크 복사]
  S->>PS: previewStateToHash(카테고리, 팔레트 7색)
  PS-->>S: #c=...&background=...
  S-->>A: 클립보드에 주소 복사 + 안내 토스트
  A->>B: 메신저 등으로 링크 전달 (앱 밖)
  B->>R: 링크 열기
  R->>PS: previewStateFromHash(location.hash)
  alt 검증 실패
    PS-->>R: null
    R-->>B: 기본 팔레트로 시작 + "공유 링크 형식이 올바르지 않습니다"
  else 성공
    PS-->>R: 카테고리 + 팔레트
    R->>R: 텍스트 색 WCAG 재보정 → 스토어에 적용 (출처: 공유)
    R->>R: history.replaceState로 주소에서 해시 제거
    R-->>B: "공유받은 팔레트를 적용했습니다"
  end
```

### 4. 프로토타입 프로젝트 생성
```mermaid
sequenceDiagram
  actor U as 사용자
  participant M as ScaffoldModal
  participant H as 스캐폴딩 훅
  participant T as templates
  participant A as AI 어댑터
  participant F as fsWriter
  participant FS as 로컬 폴더
  Note over U,M: 키·폴더 없이도 연다. 키가 없으면 AI 요청 없이 정적 템플릿·색 토큰만 쓴다
  U->>M: 프레임워크·스타일 선택 후 [로컬 폴더에 생성]
  M->>H: ProjectScaffoldSpec
  H->>F: 쓰려는 파일 중 이미 있는 파일 확인
  alt 이미 있는 파일이 있음
    F-->>U: 덮어쓸 파일 목록과 함께 확인
  end
  H->>T: 정적 템플릿 파일 목록
  H->>A: App · _theme.scss · 컴포넌트 2~3개 생성 요청 (stream)
  A-->>H: 진행률 / files[]
  H->>F: 경로 검증 후 쓰기(템플릿 + AI 파일)
  alt File System Access 지원
    F->>FS: 디렉토리 재귀 생성 + 파일 쓰기
  else 미지원
    F-->>U: ZIP(프로젝트 + wiki/ + setup 스크립트) 다운로드
  end
  H-->>U: 완료 · rationale 표시
```

## 결정 메모
- 연결한 폴더는 새로고침하면 다시 연결한다 (한 번 클릭). 폴더 핸들을 IndexedDB에 저장하지 않는다.
- AI 채팅도 프로젝트 생성과 같은 SSE 스트리밍으로 받는다.
- 생성 모드(색채학 / AI + Wiki) 전환을 없앴다. 색채학 조화가 늘 기본이고, AI 후보나 공유 링크를 적용하면 그 팔레트가 우선한다. 기준색·조화 규칙을 바꾸면 색채학 팔레트로 돌아간다. 적용한 팔레트는 기준색에서 계산할 수 없으므로 스토어에 저장한다.
- 팀 공유는 서버 없이 주소 해시 링크로만 한다 (ADR 0001 유지). 로그인·팀 라이브러리·실시간 공동 편집이 필요해지면 ADR 0001을 다시 검토한다.
- 공유 링크는 작업 공간 주소(`/#...`)에 프리뷰 새 탭과 같은 해시 형식을 쓴다. 페이지를 처음 열 때만 읽고 `hashchange`는 듣지 않는다. 새 탭으로 열리므로 받는 쪽에 덮어쓸 작업이 없다.
- 프로젝트 생성의 덮어쓰기 확인은 "폴더가 비어 있는지"가 아니라 "쓰려는 파일이 이미 있는지"로 한다. 연결한 폴더에는 늘 `wiki/`가 있어 비어 있지 않고, `wiki/`는 쓰기 범위 밖이라 덮어쓰이지 않는다. 겹치는 파일이 없으면 확인 없이 쓴다 (#30).
- `AIAdapter` 함수 형태 등 구현 세부는 `api.md`의 "구현 시 정할 항목"에서 정한다.

## 미정·확인 필요
- 없음 (배포·인프라 관련 미정은 `infrastructure.md`, 생성 파일 이름은 `api.md`)
