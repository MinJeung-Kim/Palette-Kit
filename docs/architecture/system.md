# 시스템 아키텍처

PaletteKit은 **웹(SPA) + NestJS API 서버 + Python AI 서버 + PostgreSQL**로 이루어진다 (#50, ADR 0011).
팔레트 계산·프리뷰·작업 공간·코드 변환·ZIP 만들기는 지금처럼 브라우저가 하고, 로그인 없이도 쓴다. 회원·AI 연결(공급사·키·모델)·감사 로그는 API 서버가, 디자인팀 에이전트는 AI 서버가 맡는다. 브라우저는 AI 공급사를 직접 부르지 않는다.

## 구성도
```mermaid
flowchart TB
  subgraph Browser["사용자 브라우저 (apps/web · React)"]
    UI[UI 컴포넌트<br/>헤더·계정 메뉴 · 팔레트 바 · 사이드바 · 편집기 · 프리뷰 · 생성 창 · AI 연결 관리]
    Run[실행용 페이지<br/>sandbox iframe · opaque origin]
    Engines[브라우저 엔진<br/>colorEngine · codeExporter · workspace · templates · ZIP]
    Client[API 클라이언트<br/>fetch · SSE · 액세스 토큰 · 전송 암호화]
  end

  subgraph Server["서버 (배포 방식 미정)"]
    API[API 서버 · apps/api<br/>NestJS · AuthBase 인증 · AI 연결 · 감사 로그 · 에이전트 중계]
    AIS[AI 서버 · apps/ai<br/>FastAPI · LangGraph 디자인팀 · 상태 없음]
    DB[(PostgreSQL<br/>회원 · 리프레시 토큰 · AI 연결 · 감사 로그)]
  end

  subgraph LLM["회원이 등록한 AI 공급사"]
    Known[Claude · OpenAI · Gemini]
    Compat[OpenAI 호환 https 주소]
  end

  UI --> Engines
  UI -- "postMessage: 실행 문서" --> Run
  Run -- "console · 오류 · 링크" --> UI
  UI --> Client
  Client -- "HTTPS · 같은 출처 /api · Bearer + 리프레시 쿠키" --> API
  API --> DB
  API -- "내부망 · 공유 비밀 헤더<br/>키·모델·wiki·입력 (요청마다)" --> AIS
  AIS -- "SSE: 역할 진행 · 결과 JSON" --> API
  API -- "SSE 중계" --> Client
  AIS -- "대화·생성 (stream)" --> LLM
  API -- "연결 테스트 · 모델 목록 (SSRF 방어)" --> LLM
```

## 구성 요소
| 구성 요소 | 역할 | 기술 |
| --- | --- | --- |
| UI 컴포넌트 | 편집기형 작업 공간(아래 "화면 배치"), 계정 메뉴·로그인·가입 창, AI 연결 관리 창, 생성 창, 인앱 브라우저 안내 | React, CSS Module + SCSS |
| 스토어 | 조화 규칙·적용한 팔레트·카테고리, 로그인 상태(이메일만, 액세스 토큰은 API 클라이언트 메모리에), AI 연결 요약(이름·종류·기본 모델, 키 없음), AI 채팅 대화(메모리), 작업 공간 파일(메모리) | Zustand |
| 브라우저 엔진 | colorEngine(조화·WCAG 보정), codeExporter, workspace·editorLayout, runDocument(실행용 페이지 안), templates(정적 보일러플레이트·ZIP), previewState(공유 링크) — 지금과 같다 | TypeScript 순수 모듈 (`apps/web/src/core/`) |
| API 클라이언트 | `/api` 호출, 액세스 토큰(메모리)을 `Authorization` 헤더로, 401이면 리프레시 후 한 번 재시도, 비밀번호 본문 전송 암호화, SSE 수신 | `fetch` 래퍼·Web Crypto (`apps/web/src/lib/`, AuthBase 웹 쪽을 옮김) |
| 실행용 페이지 | 작업 공간 파일을 opaque origin 샌드박스에서 실행 (#39, ADR 0010) — 지금과 같다 | `runner.html` + classic 스크립트 |
| 계약 | 웹 ↔ API 요청·응답 zod 스키마, 에이전트 결과 스키마(팔레트 후보·생성 파일) | zod (`packages/contracts`) |
| API 서버 — 인증 | AuthBase 인증 코어: 전송 암호화 공개키·challenge, 가입·로그인·리프레시 교체·로그아웃·내 정보, 비밀번호 변경·탈퇴(추가), 요청 제한 | NestJS, Prisma 저장소, bcrypt, `jsonwebtoken`, Node `crypto`, `express-rate-limit` |
| API 서버 — AI 연결 | 공급사 연결 추가·수정·삭제, 키 암호화·복호화, 연결 테스트, 모델 목록 조회, 기본 연결·모델 | NestJS, Node `crypto`, SSRF 방어 fetch |
| API 서버 — 에이전트 중계 | 액세스 토큰 확인 → 연결의 키를 복호화해 AI 서버로 넘기고 SSE를 그대로 중계 → 생성 결과의 경로·import 검증 | NestJS, `fetch` 스트림 |
| API 서버 — 감사 로그 | 계정·연결 변경 이벤트 기록 (키·비밀번호·프롬프트 없음) | Prisma |
| AI 서버 — 디자인팀 | 팔레트 그래프(아트 디렉터 → 컬러 디자이너 → 접근성 검수), 생성 그래프(UI 디자이너·프론트 개발자 → 접근성 검수), wiki 컨텍스트 조립, 출력 검증 | FastAPI, LangGraph, LangChain 공급사 통합, pydantic |
| wiki | 앱 내장 디자인 규칙 문서 8종. AI 서버가 근거로 쓴다 (화면에는 보이지 않음) | Markdown (`packages/wiki`) |
| PostgreSQL | 회원·리프레시 토큰·AI 연결(키 암호문)·감사 로그 | PostgreSQL (로컬은 Docker Compose) |

## 화면 배치
CodePen 편집기형 작업 공간이다. 제어 항목은 좁은 세로 패널 대신 헤더 아래 팔레트 바에 가로로 펼치고, 편집기와 프리뷰가 화면 폭 대부분을 쓴다.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ 앱 헤더: 로고 · 프로젝트명 · [프로젝트 생성] · 계정 메뉴(로그인 / 이메일)                    │
├──────────────────────────────────────────────────────────────────────────────┤
│ 팔레트 바: 조화 규칙 · 스와치 7색 · [공유 링크 복사]                                         │
├────┬──────────────┬─────────────────────────────┬─────────────────────────────┤
│레일│ 사이드바     │ HTML 편집기                 │ 프리뷰 (브라우저형)         │
│Files│ 파일 트리    │ preview/<카테고리>.html     │ /preview/<카테고리>.html    │
│ AI │ [⬆][+📄][+📁]│                             │ --pk-* 변수로 실시간 반영   │
│    │ [이름 검색]  ├─────────────────────────────┤ [폭▾][콘솔][새 탭][전체]    │
│    │ 작업 공간    │ script.js                   │                             │
│    │ ── 또는 ──   ├─────────────────────────────┤                             │
│    │ AI 채팅      │ [tokens.css|wireframe.css]  │ 본문 대비 n:1 · WCAG        │
│    │  대화·후보   │                             │                             │
│    │  [입력란]    │                             │ ▸ 콘솔 (경고·오류 수)       │
└────┴──────────────┴─────────────────────────────┴─────────────────────────────┘
```

- 팔레트 바: 조화 규칙, 스와치 7색, [공유 링크 복사]만 둔다 (#41). 생성 모드 전환·출처 표시·기준색 입력은 없고, 기준색은 기본값(`#3B82F6`)이다. AI 후보·공유 팔레트를 적용한 뒤 조화 규칙을 바꾸면 색채학 팔레트로 돌아간다. [공유 링크 복사]는 로그인 없이 동작한다.
- 컬러 패드 (#42): 스와치를 누르면 그 아래에 직접 만든 컬러 패드가 열린다. 채도·명도 사각형(끌기, ←→ 채도·↑↓ 명도, Shift 10%), 색상 막대, HEX 입력, [완료]. 고르는 동안 바로 프리뷰·코드에 반영하고 Esc·바깥 클릭으로 닫는다. 직접 고른 색은 바꾸지 않는다. 배경을 바꾸면 직접 고치지 않은 글자 색만 다시 보정한다. 글자 색(Text·Muted)이 배경 대비 4.5:1 미만이면 스와치에 경고 아이콘, 패드에 대비 수치를 보여 준다. 조화 규칙을 바꾸면 직접 고친 색을 버린다.
- 아이콘: 이모지 대신 `components/shared/Icon`의 직접 그린 24×24 선형 SVG 아이콘을 쓴다 (새 의존성 없음, 장식용이라 보조 기술에는 감추고 버튼이 이름을 가진다) (#41).

- 프리뷰는 작업 공간 파일을 실행한 결과를 브라우저처럼 보여 준다 (#39, ADR 0010). CodePen처럼 작업 공간 파일이 곧 실행 대상이다.
  - 실행 대상 페이지: 마지막으로 활성화한 HTML 탭(어느 칸이든). 다른 파일(문서·이미지)을 열면 마지막 HTML을 계속 보여 준다. 처음에는 `preview/<카테고리>.html`이다
  - 실행 방식: 앱 번들의 실행용 페이지(`runner.html`)를 `sandbox="allow-scripts"` iframe으로 연다 (`allow-same-origin` 없음 → opaque origin). 앱은 작업 공간 파일과 실행할 HTML 경로를 `postMessage`로 넘기고, 실행용 페이지가 `core/runDocument`로 실행 문서를 만들어 안쪽 iframe에 그린다. 앱은 사용자 HTML을 파싱하지 않는다 (`DOMParser`는 Trusted Types 대상이고 앱 CSP는 정책을 허용하지 않는다). 실행 코드는 앱 화면·토큰에 닿지 못하고 외부 요청을 보낼 수 없다
  - 실행 대상 파일: HTML, CSS(`<link>`·`@import`·`url()`), JS(classic `<script>`, ES 모듈과 작업 공간 안 상대 경로 import), 이미지·SVG. 경로는 작업 공간 기준으로 풀고(`/`로 시작하면 작업 공간 루트), 찾을 수 없는 파일·외부 주소는 콘솔에 경고한다
  - 빌드가 필요한 파일(`.scss`, `.ts`, Tailwind 소스 `@import "tailwindcss"`·`@theme`)을 연결하면 프리뷰 위에 "빌드가 필요한 파일이라 적용되지 않습니다: <경로>"를 보여 준다. 빌드(CodePen Blocks)는 별도 이슈다
  - 자동 갱신: 편집하면 늘 0.5초 뒤 다시 실행한다 (끄는 설정·실행 버튼은 없다, #41). CSS만 바뀌었으면 문서를 다시 실행하지 않고 스타일만 바꾼다. 팔레트를 바꾸면 고치지 않은 출력 파일(`tokens.css`)이 바뀌므로 같은 방식으로 스타일만 바뀐다
  - 주소 표시줄(`/preview/landing.html`), 뒤로·앞으로(실행한 페이지 기록), 새로고침(지금 페이지를 처음부터 다시 실행)
  - 링크: 실행 화면에서 작업 공간 HTML로 가는 링크를 누르면 그 파일을 편집기에 열고(열려 있으면 그 탭, 아니면 마지막으로 쓴 칸) 프리뷰도 이동한다. 같은 문서 안 `#` 링크는 그대로 동작한다. 외부 링크는 열지 않고 콘솔에 안내한다. 폼 제출·팝업·상위 창 이동은 막는다
  - 카테고리: 프리뷰에 카테고리 선택 상자는 없다 (#41). 파일 트리·편집기에서 `preview/<카테고리>.html`을 열면 그 카테고리가 된다 (AI 후보 적용·공유 링크도 카테고리를 바꾼다). 실행 중인 파일이 지워졌으면 프리뷰에 "<경로>이 없습니다. 파일 트리에서 만들거나 [처음 상태로]로 되돌리세요"를 보여 준다
  - 화면 폭 전환: 모바일 375px / 태블릿 768px / 데스크톱 전체 폭. iframe 폭을 바꾸므로 실행 코드의 미디어 쿼리가 그대로 동작한다
  - 콘솔 패널: 평소에는 숨기고, 도구 막대의 콘솔 아이콘을 누를 때만 프리뷰 아래에 연다 (#41). 경고·오류가 있으면 아이콘에 개수를 붙인다. 실행 코드의 `console.log·info·warn·error`와 처리되지 않은 오류·Promise 거부를 시간순 텍스트로 보여 준다(React 텍스트 노드). CodePen 콘솔처럼 프리뷰 아래쪽을 차지하는 어두운 패널이고, 맨 아래 입력줄(`>`)에서 JS를 실행한다(Enter 실행, ↑·↓ 이전 입력, Esc 닫기). 입력한 코드는 실행용 샌드박스 안에서만 실행되고 결과가 콘솔에 남는다. 입력줄 오른쪽에 본문 대비, [지우기], [닫기]가 있다. 다시 실행하면 비운다. 최근 200줄, 줄당 2,000자까지 둔다
  - 본문 대비(지금 팔레트 기준)는 콘솔 패널 머리에 보여 준다
  - 새 탭으로 열기·전체 화면: 새 탭은 `?view=preview` 주소로 열고, 작업 공간 탭의 실행 요청을 `BroadcastChannel`로 받아 같은 방식으로 실행한다 (아래 "결정 메모")
  - 실행 코드의 `alert`·`confirm`·`prompt`는 막고 콘솔에 안내한다 (`allow-modals` 미사용)
  - 한계: 실행 코드는 앱과 같은 프로세스에서 돌 수 있어 무한 루프가 앱 탭을 멈출 수 있다. 콘솔 패널 도움말에 안내한다
- 레일: 사이드바를 "파일"과 "AI 채팅"으로 전환한다. 펼쳐진 사이드바의 버튼을 한 번 더 누르면 사이드바를 접어 레일만 남기고(사이드바 분할 바도 숨김), 다시 누르면 편다. 접힘 상태는 저장하지 않는다.
- 파일 트리 (#33): 메모리 작업 공간의 파일을 보여 준다. 처음 파일은 앱이 만드는 출력 파일(`preview/` 카테고리 HTML 4개와 `wireframe.css`, 스타일 4종)이다. 폴더가 먼저, 그다음 파일이 이름순으로 온다. VS Code 탐색기처럼 폴더는 펼침 화살표·폴더 아이콘 노드이고 하위 항목은 들여 쓰고 안내선을 긋는다. 앱 내장 wiki는 트리에 보이지 않는다 (#35).
  - 도구 막대: [업로드]·[새 파일]·[새 폴더]·[처음 상태로]·[작업 공간 ZIP] 아이콘 버튼과 이름 검색란. 새 항목은 고른 폴더(파일을 골랐으면 그 파일의 폴더, 고른 것이 없으면 최상위)에 이름 입력란으로 만든다. Enter 만들기, Esc·포커스 이탈 취소.
  - 이름 검색: 입력하는 즉시 이름에 그 글자가 들어간 파일만 남기고(대소문자 무시) 상위 폴더를 펼친다. 결과가 없으면 "일치하는 파일이 없습니다".
  - 우클릭 메뉴(`role="menu"`): [이름 변경 (F2)]·[삭제 (Delete)]. Shift+F10·메뉴 키로도 연다. ↑/↓ 이동, Enter 실행, Esc·바깥 클릭으로 닫고 원래 항목으로 포커스를 돌린다.
  - 삭제는 확인 창을 거친다 ("작업 공간에서 지웁니다. 새로고침하면 처음 상태로 돌아갑니다", 폴더면 안의 항목 수). 열린 탭은 닫고, 이름이 바뀌면 탭 이름도 바꾼다.
  - 업로드: 텍스트(html·css·scss·js·ts·json·md·svg·txt)와 이미지(png·jpg·webp·gif), 파일당 5MB. 이미지는 data URL로 메모리에 둔다 (CSP `img-src data:` 안에서 표시). 같은 이름이 있으면 바꿀지 확인한다.
  - [처음 상태로]: 확인 후 작업 공간을 처음 출력 파일로 되돌린다. [작업 공간 ZIP]: 지금 트리의 파일을 그대로 `palettekit-workspace.zip`으로 내려받는다.
  - 성공한 작업은 따로 알리지 않는다. 이름 입력란은 입력하는 즉시 이름(중복·쓸 수 없는 이름)을 검증해 문제가 있으면 입력란을 빨갛게 표시하고 Enter로 확정하지 않는다. 화면에 오류 문구는 띄우지 않고 사유는 보조 기술용 설명으로만 둔다 (#47). 우클릭 메뉴 항목은 호버·키보드 포커스일 때만 강조한다. 빈 이름으로 Enter를 누르면 취소한다. 그 밖의 실패(업로드에서 거른 파일의 형식·크기·개수·용량 사유, ZIP 실패)는 오른쪽 아래 토스트로 알린다.
- 편집기 (#34): 작업 공간의 텍스트 파일을 편집한다. 라이브러리 없이 textarea 위에 Shiki 구문 강조 토큰을 겹쳐 그린다(줄 번호 포함). Tab은 공백 2칸 들여쓰기, Esc 다음 Tab은 포커스를 다음 요소로 옮긴다. 고친 파일은 탭·트리에 점 표시를 붙인다. 편집기 아래 막대·[코드 복사]·[원래대로]는 없다 (#41). 이미지 파일은 그림으로 보여 준다. 편집 내용은 메모리에만 있고, 고치면 프리뷰가 다시 실행된다 (#39).
- 편집기 칸·탭 (#43): 처음에는 위에서부터 HTML(`preview/<카테고리>.html`) / `script.js` / 스타일(`tokens.css`·`preview/wireframe.css`) 세 칸이고 높이는 같다 (#45). 칸 이름은 화면 순서대로 "편집기 1~4"다.
  - 파일 트리에서 연 파일은 이미 열려 있으면 그 탭으로, 아니면 마지막으로 쓴 칸에 연다. 탭은 X(또는 가운데 버튼 클릭)로 닫는다. 활성 탭을 닫으면 오른쪽(없으면 왼쪽) 탭이 활성화된다.
  - VS Code처럼 탭을 끌어 놓는다: 탭 줄에 놓으면 그 자리로(순서 바꾸기·다른 칸으로 이동), 칸 가운데에 놓으면 그 칸으로, 가장자리(25%)에 놓으면 그 방향으로 새 칸을 나눈다. 놓을 자리를 겹쳐 보여 준다. 칸은 상하·좌우로 최대 4개다.
  - 키보드 대안: 탭에서 우클릭·Shift+F10·메뉴 키로 탭 메뉴를 열어 [오른쪽으로 분할]·[아래로 분할]·[다음 칸으로 이동]·[닫기]를 고른다.
  - 칸의 마지막 탭을 빼거나 닫으면 그 칸을 닫는다. 칸이 하나 남으면 비어도 두고 "열린 파일이 없습니다"를 보여 준다. 칸 사이 분할 바로 크기를 바꾼다(최소 120px). 배치는 메모리에만 두고 새로고침하면 처음 세 칸으로 돌아간다.
- AI 채팅 패널: 위에서부터 패널 머리(쓰는 연결·모델, [새 대화]), 상태 안내(로그인 안 함 → [로그인], 연결 없음 → [AI 연결 관리]), 대화 목록, 입력란. 응답을 기다리는 동안 지금 일하는 역할(아트 디렉터·컬러 디자이너·접근성 검수)과 받은 글자 수를 보여 준다 (#50).
  - 대화 목록은 `role="log"`로 새 메시지를 보조 기술에 알린다. 첫 메시지는 앱의 질문 템플릿이고 [템플릿 넣기] 버튼이 붙는다.
  - 후보 추천 메시지는 후보 카드 2~3장을 세로로 쌓는다. 카드: 이름, 한 줄 요약, 스와치 7색(색 칩 + 역할·HEX 글자), [적용], [근거 보기] 펼침(추천 근거, 참고한 배색 사례 — 앱 내장 wiki 문서 이름과 사례 이름을 글로만 보여 준다, 레퍼런스 사이트 링크·검색어 복사). 적용한 카드에는 "적용됨"을 표시한다.
  - 입력란: 여러 줄 입력. Enter 보내기, Shift+Enter 줄바꿈 (한글 조합 중 Enter는 보내지 않는다). 응답을 기다리는 동안 [보내기] 대신 [중지]를 보여 준다. 남은 글자 수를 표시한다.
  - 에러는 대화 안에 안내 메시지로 넣고 [다시 시도]를 붙인다. 리프레시까지 실패하면 로그인 창을, 공급사 키 오류는 AI 연결 관리 창을 연다.
  - 레일을 오가거나 사이드바를 접어도 대화는 유지한다 (DOM에서 빼지 않고 숨긴다).
- 계정 (#50): 헤더 오른쪽에 로그인 전에는 [로그인], 로그인 후에는 이메일 버튼(계정 메뉴)을 둔다. 계정 메뉴: [AI 연결 관리]·[비밀번호 변경]·[로그아웃]·[회원 탈퇴].
  - 로그인·가입 창: 한 창에서 탭으로 바꾼다. 이메일·비밀번호(가입은 비밀번호 확인 포함), 비밀번호 정책 안내, "비밀번호를 잊으면 복구할 수 없습니다" 안내. 오류는 입력란 아래에 글로 보여 준다.
  - 회원 탈퇴: 비밀번호를 다시 입력하고 "AI 연결과 키가 모두 지워집니다"를 확인한 뒤 진행한다.
- AI 연결 관리 창 (#50): 연결 목록(이름, 종류, 마스킹 키, 기본 모델, 기본 연결 표시, [편집]·[삭제])과 [연결 추가].
  - 연결 추가: 종류(Claude·OpenAI·Gemini·OpenAI 호환) → 이름·키(·https 주소) → [연결 확인]으로 모델 목록을 받는다 → 쓸 모델 체크·기본 모델 선택 → [저장]. 목록을 못 받으면 모델 ID 직접 입력란을 보여 준다.
  - 키 입력란은 저장 뒤 비우고 다시 보여 주지 않는다. "이 앱 전용 키를 만들고 공급사 콘솔에서 사용 한도를 걸어 두세요"라고 안내한다.
- 너비 조절: 사이드바↔편집기, 편집기↔프리뷰 경계의 분할 바를 끌어 너비를 바꾼다. 범위는 사이드바 200~420px, 편집기 320~900px이고, 프리뷰는 항상 최소 360px을 남긴다. 공간이 모자라면 사이드바 너비를 먼저 지키고 편집기를 줄인다(사이드바를 접으면 편집기가 저장한 너비까지 다시 넓어진다). 편집기 칸 사이의 분할 바로 칸 크기도 바꾼다(칸마다 최소 120px, 저장하지 않음). 키보드(세로 바 ←/→, 가로 바 ↑/↓, 16px · Shift 64px, Home/End 최소·최대)로도 조절하고, 더블클릭하면 기본 크기로 돌아간다. 사이드바·편집기 너비는 `localStorage`에 화면 설정(개인정보 아님)으로 저장해 새로고침 후에도 유지한다. 분할 바는 `role="separator"`로 현재·최소·최대 값을 보조 기술에 알린다.
- 좁은 화면(약 1180px 미만)에서는 편집기와 프리뷰를 아래로 쌓고 분할 바를 숨긴다.
- 화면 사이 이동과 카테고리·사이드바 전환에는 View Transition을 쓰고, 동작 줄이기 설정을 따른다.

## 모듈 경계
- **웹 (`apps/web`)**: 지금 구조(`types`·`store`·`core`·`hooks`·`lib`·`components`·`runner`)를 그대로 옮긴다. 브라우저 AI 어댑터(`adapters/`)·키 저장소(`apiKeyVault`)·프롬프트 조립(`chatPrompt`·`projectPrompt`)·wiki 조립은 서버로 옮기고 웹에서 지운다. 서버 호출은 `lib/`의 API 클라이언트로만 하고, 컴포넌트는 훅을 거친다. 의존 방향 `components` → `hooks` → `store`·`core` → `lib`·`types`는 그대로다.
- **계약 (`packages/contracts`)**: 웹과 API가 함께 쓰는 zod 스키마·타입. 런타임 의존은 zod뿐이다. AI 서버의 pydantic 모델은 이 스키마와 같은 모양으로 둔다 (변경 시 함께 고친다).
- **API 서버 (`apps/api`)**: AuthBase의 Feature-based 구조를 따른다. `core/`(설정·에러·로거·라이브러리 래퍼·전송 암호화·challenge·요청 제한·예외 필터·주입 토큰)와 `features/`(`auth`(AuthBase), `account`(비밀번호 변경·탈퇴), `connections`(공급사 연결·키·모델 목록), `agent`(에이전트 중계·생성 파일 검증), `audit`(감사 로그)). 키 암호화(`core/key-cipher.ts`)·SSRF 방어 fetch(`core/outbound.ts`)·Prisma 클라이언트(`core/prisma.ts`)도 `core/` 래퍼로 둔다. 계층은 `controller`(HTTP 입출력) → `service`(업무 규칙) → `repository`(데이터 접근, 계약 + Prisma·인메모리 구현)만 허용한다. 응답에 DB 모델을 그대로 내보내지 않는다.
- **AI 서버 (`apps/ai`)**: `api/`(FastAPI 라우터, 내부 인증), `graphs/`(LangGraph 그래프: 팔레트·생성), `agents/`(역할별 노드와 프롬프트), `models/`(공급사별 채팅 모델 생성), `wiki/`(문서 읽기·연관도·컨텍스트 조립), `schemas/`(pydantic). DB·디스크에 아무것도 저장하지 않는다.
- **키 경계**: 키 원문은 API 서버 메모리에서 복호화되어 AI 서버 요청 본문으로만 넘어가고, 어느 쪽도 로그·응답·저장소에 남기지 않는다. 브라우저에는 마스킹한 값만 간다.
- **SSRF 경계**: 회원이 넣은 주소로 나가는 요청은 API 서버의 `outbound` 모듈과 AI 서버의 같은 규칙(주소 검사 후 그 IP로만 연결)만 거친다.

## 코드 구조
```text
palettekit/
├── package.json                 # pnpm workspace 루트 (공통 스크립트)
├── pnpm-workspace.yaml
├── docker-compose.yml           # 로컬 PostgreSQL
├── apps/
│   ├── web/                     # 지금 앱 (Vite · React)
│   │   ├── index.html · vite.config.ts   # 개발 서버가 /api를 API 서버로 프록시
│   │   └── src/
│   │       ├── types/ · store/ · hooks/ · components/ · runner/ · styles/
│   │       ├── core/            # colorEngine · codeExporter · workspace · editorLayout · paletteEdit
│   │       │                    #   runDocument · runProtocol · templates · previewState · aiProjectFiles(화면 표시용 계획)
│   │       ├── lib/             # apiClient(fetch·SSE·토큰 재발급), transportCrypto(Web Crypto), zip, download, syntaxHighlighter
│   │       └── components/
│   │           ├── account/     # 로그인·가입 창, 계정 메뉴, 비밀번호 변경, 탈퇴 확인 (새 묶음 폴더)
│   │           └── connections/ # AI 연결 관리 창: 연결 목록·추가·모델 선택 (새 묶음 폴더)
│   ├── api/                     # NestJS
│   │   ├── prisma/schema.prisma · migrations/
│   │   └── src/
│   │       ├── main.ts · app.ts · app.module.ts · health.controller.ts · api-docs.ts   # AuthBase 구조
│   │       ├── core/            # config · errors · logger · password-hasher · token · rate-limiter
│   │       │                    #   transport-crypto · challenge-store · key-cipher · outbound · prisma · 필터·파이프·가드
│   │       └── features/        # auth(AuthBase, repositories/: 계약 + prisma·in-memory) · account · connections · agent · audit
│   │   └── tests/               # src 구조 미러링 (Vitest, 저장소 계약 테스트)
│   └── ai/                      # FastAPI · uv
│       ├── pyproject.toml · uv.lock
│       └── src/palettekit_ai/
│           ├── main.py · api/ · graphs/ · agents/ · models/ · wiki/ · schemas/
│           └── tests/
└── packages/
    ├── contracts/               # zod 스키마 (웹·API 공유)
    └── wiki/                    # 앱 내장 wiki 문서 8종 (Markdown). AI 서버가 읽는다
```

## 주요 요청 흐름

### 1. 회원가입·로그인 (AuthBase)
```mermaid
sequenceDiagram
  actor U as 사용자
  participant W as 웹
  participant A as API 서버
  participant D as PostgreSQL
  U->>W: 이메일·비밀번호 입력
  W->>A: GET /api/auth/transport-key
  A-->>W: { keyId, publicKey(RSA), challenge }
  Note over W: 일회용 AES-256 키·IV로 { challenge, data } 암호화 (purpose를 AAD로)<br/>AES 키는 RSA-OAEP로 감싼다
  W->>A: POST /api/auth/register 또는 /login (봉투)
  A->>A: 요청 제한 → 봉투 복호화·challenge 소비 → zod 검증
  alt 가입
    A->>A: 비밀번호 정책 · bcrypt 해시
    A->>D: User 생성 · AuditLog(signup)
    A-->>W: 201 { user } (웹은 새 challenge로 이어서 로그인)
  else 로그인
    A->>D: 이메일로 조회 (없으면 더미 해시로 같은 시간 검증)
    A->>D: RefreshToken(해시) 저장 · AuditLog(login.success | login.failure)
    A-->>W: { accessToken(JWT 15분), user } + Set-Cookie: 리프레시(httpOnly·Secure·SameSite=Strict·Path=/api/auth)
  end
  Note over W: 액세스 토큰은 메모리에만 둔다. 새로고침하면 POST /api/auth/refresh로 다시 받는다
  W->>A: POST /api/auth/refresh (쿠키)
  A->>D: 원자적 revoke 성공 시 새 리프레시 발급 · 이미 폐기된 토큰이면 그 회원 토큰 모두 폐기
  A-->>W: 새 accessToken + 새 쿠키
```
- 로그인 실패는 이메일이 없을 때와 비밀번호가 틀렸을 때 같은 응답·비슷한 시간을 준다 (계정 존재 여부를 알리지 않음). 로그인·가입은 IP당 요청 수를 제한한다.
- 비밀번호를 바꾸면 그 회원의 모든 리프레시 토큰을 폐기하고 지금 기기에 새로 발급한다. 다른 기기는 액세스 토큰이 끝나는 최대 15분 안에 끊긴다. 탈퇴하면 비밀번호를 다시 확인한 뒤 회원·리프레시 토큰·AI 연결을 지우고, 감사 로그는 회원 연결을 끊고 남긴다 (`data.md`).

### 2. AI 연결 추가 (모델 목록 받기)
```mermaid
sequenceDiagram
  actor U as 사용자
  participant W as 웹 (AI 연결 관리)
  participant A as API 서버
  participant O as outbound (SSRF 방어)
  participant P as AI 공급사
  participant D as PostgreSQL
  U->>W: 종류(Claude·OpenAI·Gemini·OpenAI 호환) · 이름 · 키 (· https 주소)
  W->>A: POST /api/connections (Bearer)
  opt OpenAI 호환
    A->>O: 주소 검사 (https · DNS 결과가 공인 IP)
    O-->>A: 허용 / 거부
  end
  A->>O: 모델 목록 요청 (키는 헤더로)
  O->>P: GET 모델 목록
  alt 성공
    P-->>A: 모델 ID 목록
  else 401·403
    A-->>W: 키 오류 (저장하지 않음)
  else 목록 API 없음 (호환 주소)
    A-->>A: 빈 목록 → 직접 입력 안내
  end
  A->>A: 키 AES-256-GCM 암호화 (새 IV)
  A->>D: AiConnection(암호문·IV·마스킹 값·모델 목록) · AuditLog(connection.create)
  A-->>W: 연결 요약 (마스킹 키 · 모델 목록, 키 원문 없음)
  U->>W: 쓸 모델 체크 · 기본 모델 · 기본 연결
  W->>A: PATCH /api/connections/:id
```
- 알려진 3사는 각 공급사의 모델 목록 API로 받는다. [모델 목록 새로고침]으로 다시 받을 수 있다. 목록에 없는 모델 ID도 직접 넣을 수 있다 (형식 검사만).
- 키는 바꾸기·삭제만 할 수 있고 다시 보여 주지 않는다.

### 3. 디자인팀 에이전트 — 팔레트 추천
```mermaid
sequenceDiagram
  actor U as 사용자
  participant W as 웹 (AI 채팅)
  participant A as API 서버
  participant G as AI 서버 (LangGraph)
  participant P as AI 공급사
  U->>W: 메시지 보내기
  W->>A: POST /api/agent/palette (대화 · 카테고리 · 팔레트, Bearer) — SSE
  A->>A: 액세스 토큰 확인 · 기본 연결의 키 복호화
  A->>G: POST /internal/palette (키 · 모델 · 공급사 종류 · 주소 · 대화 · studio) — SSE
  G->>G: wiki 컨텍스트 조립 (카테고리 · brief 키워드)
  G->>P: 아트 디렉터: 요구 정리 · 되묻기 판단
  alt 정보 부족 (되묻기 3번 미만)
    G-->>A: event: result { type: question }
  else 충분
    G->>P: 컬러 디자이너: wiki 사례 근거 후보 2~3개
    G->>G: 접근성 검수: HEX·대비 계산 (코드) + 규칙 확인
    opt 검수 실패 (최대 2번)
      G->>P: 컬러 디자이너에게 사유와 함께 되돌림
    end
    G->>G: sources·references를 이번 wiki 파일명·호스트와 대조해 거르기
    G-->>A: event: result { type: recommendation }
  end
  Note over G,A: 진행 중에는 event: progress { role, receivedChars }
  A-->>W: SSE 그대로 중계 (키·프롬프트 없음)
  W-->>U: 역할 진행 표시 → 질문 또는 후보 카드
```
- 대화는 웹 메모리에만 있고, 요청마다 검증된 이전 응답을 다시 보낸다. API·AI 서버는 대화를 저장하지 않는다.
- 접근성 검수의 대비 계산은 모델이 아니라 코드로 한다 (WCAG 공식). 텍스트 색은 웹에서 적용할 때 `enforceContrast`로 한 번 더 보정한다.
- 사용자가 [중지]하면 웹이 요청을 끊고, API 서버는 AI 서버 요청을 끊는다.

### 4. 팔레트 공유 링크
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

### 5. 디자인팀 에이전트 — 프로젝트 생성 (ZIP 내려받기)
```mermaid
sequenceDiagram
  actor U as 사용자
  participant M as 생성 창 (웹)
  participant T as templates (웹)
  participant A as API 서버
  participant G as AI 서버 (LangGraph)
  participant P as AI 공급사
  participant Z as ZIP 래퍼 (웹)
  Note over U,M: 로그인하지 않았거나 연결이 없으면 AI 없이 정적 템플릿·색 토큰만 담는다
  U->>M: 프레임워크·스타일·요청 사항 후 [디자인팀에 맡기기]
  M->>A: POST /api/agent/project (스펙 · 팔레트 · 요청 사항) — SSE
  A->>G: POST /internal/project (키 · 모델 · 스펙 · 팔레트 · 요청 사항)
  G->>P: UI 디자이너·프론트 개발자: App · 기본 화면 스타일 · 컴포넌트 2~3개
  G->>G: 접근성 검수: 대비·시맨틱 마크업·alt·버튼 이름 확인
  opt 검수 실패 (최대 1번) 또는 출력 잘림
    G->>P: 사유와 함께 다시 (잘림이면 컴포넌트 1개로)
  end
  G-->>A: event: result { rationale, files[] }
  A->>A: 경로·import 검증 (aiProjectFiles 규칙, 정적 파일과 겹치면 버림, 그 밖 위반이면 실패)
  A-->>M: event: result (검증된 files) 또는 event: error
  M->>T: 정적 템플릿 + 색 토큰 파일 (늘 지금 팔레트)
  M->>Z: 합쳐서 ZIP
  Z-->>U: palettekit-starter.zip · AI 설명 · AI 파일 표시
  alt 실패
    M-->>U: 사유 + [다시 시도] · [AI 없이 내려받기]
  end
```
- #31에서 브라우저에 만든 검증 규칙(허용 경로·import 범위·응답 전체 거부)을 API 서버로 옮긴다. 웹은 화면 표시용 파일 목록만 계산한다.
- 정적 템플릿·색 토큰·ZIP은 지금처럼 웹이 만든다. 서버는 AI 파일만 돌려준다.

### 6. 메모리 작업 공간 (#33, #34)
```mermaid
sequenceDiagram
  actor U as 사용자
  participant T as 파일 트리 · 편집기
  participant H as 작업 공간 훅
  participant W as workspace (core)
  participant S as 스토어
  Note over S: 작업 공간은 메모리에만 있다. 사용자 기기의 파일은 읽거나 쓰지 않는다
  U->>T: [새 파일]·[업로드]·우클릭 [이름 변경]·[삭제]·편집
  T->>H: 작업 + 대상 경로 + 내용
  H->>W: 이름·경로·형식·크기 검증
  alt 검증 실패
    W-->>T: 사유 안내
  else 삭제·같은 이름 업로드·처음 상태로
    T-->>U: 확인 창
  end
  H->>S: 작업 공간 갱신 (추가·이름 변경·삭제·편집 내용)
  S->>W: 출력 파일 = 팔레트·카테고리로 계산 + 고친 내용 덮어 보기
  W-->>T: 트리·탭 다시 그림 (고친 파일 ●)
  opt [작업 공간 ZIP]
    H->>W: 지금 파일 목록
    H-->>U: palettekit-workspace.zip 내려받기
  end
```

### 7. 실행형 프리뷰 (#39)
```mermaid
sequenceDiagram
  actor U as 사용자
  participant E as 편집기·팔레트 바
  participant H as 실행 훅
  participant R as 실행용 페이지 (sandbox, opaque origin)
  participant D as runDocument (core, 실행용 페이지 안)
  participant I as 안쪽 iframe (srcdoc)
  Note over R,I: allow-same-origin 없음 → 앱 저장소·DOM 접근 불가, connect-src 'none'
  U->>E: HTML·CSS·JS 편집 / 팔레트 변경
  E->>H: 작업 공간 변경
  H->>H: 0.5초 대기
  H->>R: pk:run (실행할 HTML 경로 + 작업 공간 파일)
  R->>D: 실행 문서 만들기
  D-->>R: 실행 문서 · 골격 · 스타일 · 빌드 필요·누락 파일
  alt 골격이 이전과 같음 (CSS만 바뀜)
    R->>I: pk:styles (스타일만 교체)
  else 그 밖
    R->>I: srcdoc 교체 (다시 실행)
  end
  R-->>H: pk:report (render·styles, 빌드 필요, 문제)
  I-->>R: console · 오류 · 링크 이동
  R-->>H: pk:console · pk:error · pk:navigate
  H->>H: event.source 확인 + zod 검증
  H-->>U: 콘솔 패널 · 편집기에 링크 대상 열기
```

## 결정 메모
- 서버 구조로 전환한다 (#50, ADR 0011). 로그인 없이 쓰던 브라우저 기능(팔레트·프리뷰·작업 공간·공유 링크·정적 ZIP)은 그대로 두고, AI 기능만 로그인과 등록한 연결을 요구한다.
- 브라우저는 AI 공급사를 부르지 않는다. 앱 CSP `connect-src`는 `'self'`만 남긴다 (`/api`는 같은 출처). 키는 API 서버 DB에 암호문으로만 있다.
- DB는 API 서버만 다룬다. AI 서버는 상태가 없고, 요청마다 키·모델·입력을 받아 처리한 뒤 잊는다.
- 디자인팀 에이전트가 AI 채팅 추천과 프로젝트 생성을 대신한다. 응답 형식(되묻기·후보·생성 파일)은 지금 계약을 이어 쓰고, 진행 이벤트에 지금 일하는 역할을 더한다 (`api.md`).
- AI 결과의 최종 검증(후보의 sources·references 대조, 생성 파일의 경로·import)은 서버가 한다. 웹은 받은 값을 zod로 다시 확인하고 텍스트로만 그린다.
- 작업 공간은 브라우저 메모리 안의 일회용이다. 서버로 보내지 않는다 (#33, #34, ADR 0009).
- 앱은 사용자 기기의 파일·폴더를 읽거나 쓰지 않는다. AI 근거는 앱 내장 wiki 8종뿐이다 (#35, ADR 0005, ADR 0008).
- 프리뷰는 작업 공간 파일을 opaque origin 샌드박스에서 실행한다 (#39, ADR 0010). 서버 전환과 관계없이 유지한다.
- 공유 링크는 지금처럼 주소 해시만 쓰고 서버에 저장하지 않는다.
- 출력 HTML·새 탭 프리뷰·실행 코드의 대화 상자 제한은 지금과 같다 (#39).

## 미정·확인 필요
- 배포·운영 환경은 기능 구현 후 정한다 (`infrastructure.md`)
