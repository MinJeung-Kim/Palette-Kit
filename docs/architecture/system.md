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
    UI[UI 컴포넌트<br/>Header · ControlPanel · PreviewCanvas · CodePanel · ScaffoldModal]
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
| UI 컴포넌트 | 3단 스튜디오 화면(제어·Wiki 패널 / 프리뷰 캔버스 / 코드·생성 패널), 헤더 카테고리 탭, 모달 | React, CSS Module + SCSS |
| 스토어 | 팔레트, 카테고리, 생성 모드, 폴더 연결 상태, 키 설정 여부, 생성 진행 상태 | Zustand |
| colorEngine | HSL 조화 규칙으로 팔레트 산출, 상대 휘도 계산, 텍스트 색 WCAG 보정 | TypeScript (순수 함수) |
| codeExporter | 팔레트를 CSS Variables / SCSS Tokens / Tailwind config 문자열로 변환 | TypeScript (순수 함수) |
| wikiRagEngine | `wiki/` 시딩, `.md` 스캔, 카테고리 연관도 정렬, 문자 수 예산 내 `<design_wiki>` 조립 | File System Access API |
| fsWriter | 디렉토리 재귀 생성·파일 쓰기, 경로 검증, 미지원 브라우저 ZIP 폴백 | File System Access API, JSZip |
| templates | `package.json`, `tsconfig.json`, `vite.config.ts` 등 정적 보일러플레이트, ZIP용 `setup.sh`/`setup.bat` | TypeScript |
| apiKeyVault | 키 저장(세션 기본, 선택 시 AES-GCM 암호화 후 localStorage)·조회·즉시 삭제 | Web Storage, Web Crypto API |
| AI 어댑터 | 공급사별 호출을 공통 인터페이스로 통일, SSE 스트리밍 수신, 안전 JSON 추출 | fetch, zod |
| 정적 호스팅 | 번들 배포, HTTPS, CSP 헤더, SPA 라우팅 | S3, CloudFront, ACM, Route 53 |

## 모듈 경계
- `core/`(colorEngine, codeExporter, wikiRagEngine, fsWriter, templates, apiKeyVault)는 React를 모르는 순수 모듈이다.
- `adapters/`는 AI 공급사 호출만 담당한다. 공급사 엔드포인트·헤더·응답 형식 차이는 어댑터 밖으로 새지 않는다.
- `core`와 `adapters`는 서로 직접 의존하지 않는다. "Wiki 컨텍스트 조립 → AI 호출 → 응답 검증 → 파일 쓰기" 흐름은 `hooks/`에서 조합한다.
- 의존 방향: `components` → `hooks` → `store`·`core`·`adapters` → `lib`·`types`.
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
    │   └── palettekit.ts          # 전역 도메인 타입
    ├── store/
    │   └── useStudioStore.ts      # Zustand 상태
    ├── core/
    │   ├── colorEngine.ts         # 색채학 알고리즘 + WCAG 보정
    │   ├── wikiRagEngine.ts       # wiki/ 시딩·스캔·컨텍스트 조립
    │   ├── codeExporter.ts        # CSS / SCSS / Tailwind 변환
    │   ├── fsWriter.ts            # File System Access 쓰기 + ZIP 폴백
    │   ├── templates.ts           # 정적 보일러플레이트
    │   └── apiKeyVault.ts         # 키 저장소
    ├── adapters/
    │   ├── aiAdapter.ts           # 공통 인터페이스 + 안전 JSON 파서
    │   ├── claudeAdapter.ts
    │   ├── openaiAdapter.ts
    │   └── geminiAdapter.ts
    ├── hooks/                     # core·adapters·store를 엮는 훅
    ├── lib/                       # fetch/SSE 클라이언트, JSZip 등 라이브러리 래퍼
    ├── components/
    │   ├── Header/                # 카테고리 탭, API 키 모달, 폴더 연결 상태
    │   ├── ControlPanel/          # 생성 모드, 기준색 피커, 스와치 미세 조정
    │   ├── PreviewCanvas/         # 4종 와이어프레임, CSS 변수 주입
    │   ├── CodePanel/             # 코드 뷰어, 복사
    │   └── ScaffoldModal/         # 프레임워크·스타일 선택, 생성 진행률
    └── styles/
        ├── _variables.scss        # Studio UI 디자인 토큰
        ├── _mixins.scss
        └── global.scss
```

사용자 로컬 작업 폴더 (앱 저장소가 아님):
```text
my-palettekit-workspace/
├── wiki/        # 디자인 규칙 문서 (최초 연결 시 4종 시딩, 사용자 편집 가능)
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
      W->>FS: wiki/ 생성 + 기본 문서 4종 쓰기
    end
    UI-->>U: 연결됨 표시
  end
```

### 2. AI + Wiki 팔레트 추천
```mermaid
sequenceDiagram
  actor U as 사용자
  participant H as 추천 훅
  participant W as wikiRagEngine
  participant V as apiKeyVault
  participant A as AI 어댑터
  participant P as AI 공급사
  participant C as colorEngine
  U->>H: 기준색·키워드 입력 후 [팔레트 추천 실행]
  H->>W: buildWikiContext(handle, category)
  W-->>H: design_wiki 블록 (없으면 빈 문자열)
  H->>V: 선택 공급사 키 조회
  H->>A: 추천 요청(프롬프트, 컨텍스트, 키)
  A->>P: HTTPS 직접 호출 (stream)
  P-->>A: SSE 청크
  A->>A: JSON 추출 → zod 검증
  alt 401 / 429 / 검증 실패
    A-->>H: 에러 종류
    H-->>U: 키 재입력 모달 / 한도 안내 / 재시도 안내
  else 성공
    A-->>H: 팔레트 + rationale
    H->>C: HEX 검증 + 텍스트 색 WCAG 보정
    C-->>H: 보정된 팔레트
    H-->>U: 스토어 갱신 → 프리뷰·코드·근거 표시
  end
```

### 3. 프로토타입 프로젝트 생성
```mermaid
sequenceDiagram
  actor U as 사용자
  participant M as ScaffoldModal
  participant H as 스캐폴딩 훅
  participant T as templates
  participant A as AI 어댑터
  participant F as fsWriter
  participant FS as 로컬 폴더
  U->>M: 프레임워크·스타일 선택 후 [로컬 경로에 프로젝트 생성]
  M->>H: ProjectScaffoldSpec
  H->>F: 대상 폴더 비어 있는지 확인
  alt 비어 있지 않음
    F-->>U: 덮어쓰기 확인
  end
  H->>T: 정적 템플릿 파일 목록
  H->>A: 핵심 UI 파일 3~5개 생성 요청 (stream)
  A-->>H: 진행률 / files[]
  H->>F: 경로 검증 후 쓰기(템플릿 + AI 파일)
  alt File System Access 지원
    F->>FS: 디렉토리 재귀 생성 + 파일 쓰기
  else 미지원
    F-->>U: ZIP(프로젝트 + wiki/ + setup 스크립트) 다운로드
  end
  H-->>U: 완료 · rationale 표시
```

## 미정·확인 필요
- 미정: WCAG 보정 한계 — 설계는 흰색과 `#0F172A` 중 대비가 큰 쪽을 고르지만, 중간 명도 배경(예: `#7B7B7B`)에서는 최대 4.23:1이라 4.5:1을 못 맞춘다. 이때 배경 명도를 조정할까요, 글자색 후보를 늘릴까요(예: 순수 검정), 경고만 표시할까요?
- 미정: `AIAdapter` 공통 인터페이스의 메서드 시그니처 — 설계에 없다. 구현 착수 시 `api.md`와 함께 확정한다.
- 미정: 연결한 폴더 핸들을 새로고침 후에도 유지할지 — 유지하려면 IndexedDB 저장이 필요하고 privacy 규칙 예외가 된다. 설계상으로는 유지하지 않는다(재연결).
- 미정: AI 팔레트 추천 응답을 스트리밍으로 받을지 — 설계는 코드 생성에 스트리밍을 명시하고, 추천에도 공통 어댑터의 SSE 수신을 전제한다.
