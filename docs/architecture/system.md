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
    UI[UI 컴포넌트<br/>AppHeader · PaletteBar · Sidebar · CodeEditors · PreviewPanel · ScaffoldModal]
    Run[실행용 페이지<br/>sandbox iframe · opaque origin]
    Store[Zustand 스토어]
    Color[colorEngine<br/>조화 규칙 · WCAG 보정]
    Exporter[codeExporter<br/>CSS · SCSS · Tailwind]
    Wiki[wikiRagEngine<br/>앱 내장 wiki · 컨텍스트 조립]
    Zip[templates · ZIP<br/>프로젝트 내려받기]
    Vault[apiKeyVault<br/>sessionStorage · AES-GCM]
    AI[AI 어댑터<br/>Claude · OpenAI · Gemini]
  end

  subgraph Local["사용자 로컬 PC"]
    Download[내려받은 ZIP<br/>사용자가 직접 풂]
  end

  subgraph LLM["사용자 선택 AI 공급사"]
    Anthropic[Anthropic]
    OpenAI[OpenAI]
    Gemini[Google Gemini]
  end

  CF -- "1. 정적 번들 로드" --> UI
  Wiki -- "2. design_wiki 블록" --> AI
  AI -- "3. 컨텍스트 + 프롬프트" --> LLM
  LLM -- "4. JSON 팔레트 · 코드 (SSE)" --> AI
  Zip -- "5. ZIP 내려받기" --> Download
  Vault --> AI
  UI -- "postMessage: 실행 문서" --> Run
  Run -- "console · 오류 · 링크" --> UI
```

## 구성 요소
| 구성 요소 | 역할 | 기술 |
| --- | --- | --- |
| UI 컴포넌트 | 편집기형 작업 공간(아래 "화면 배치"): 앱 헤더, 팔레트 바(공유 링크 복사 포함), 레일·사이드바(파일 트리 / AI 채팅), HTML·스타일 편집기, 프리뷰, 모달, 인앱 브라우저 안내 배너 | React, CSS Module + SCSS |
| 스토어 | 기준색(기본값 고정)·조화 규칙, 적용한 팔레트(AI 후보·공유 링크), 카테고리, 키 설정 여부, AI 채팅 대화·진행 상태, 생성 진행 상태, 작업 공간 파일(메모리) | Zustand |
| 채팅 프롬프트 조립 | 시스템 프롬프트, 대화 내역(검증된 값 재직렬화), `<design_wiki>`·`<studio>` 블록, 되묻기 상한 표시(`<must_recommend/>`)를 공급사 중립 메시지 목록으로 조립 | TypeScript (순수 함수, `core/`) |
| 공유 링크 | 카테고리·팔레트 7색을 주소 해시로 만들고 읽기 (프리뷰 새 탭과 같은 해시 형식·검증, `core/previewState.ts` 재사용) | TypeScript (순수 함수, zod) |
| colorEngine | HSL 조화 규칙으로 팔레트 산출(`generateMathPalette`), 상대 휘도 계산, 텍스트 색 WCAG 보정(`enforceContrast`: 흰색·`#0F172A` 중 큰 쪽 → 미달이면 `#000000`, `textMuted`는 명도 조정. `data.md`) | TypeScript (순수 함수) |
| codeExporter | 팔레트를 CSS Variables / SCSS Tokens / Tailwind config 문자열로 변환 | TypeScript (순수 함수) |
| workspace | 작업 공간 파일 모델: 출력 파일 만들기(팔레트·카테고리), 고친 내용 덮어 보기, 경로·이름 검증, 추가·업로드·이름 변경·삭제, 이름 검색, 작업 공간 ZIP 목록 (#33) | TypeScript (순수 함수, `core/workspace.ts`) |
| runDocument | 작업 공간 파일로 실행 문서를 만든다: 경로 풀기, CSS 인라인, 스크립트 인라인, ES 모듈 상대 import·이미지를 `data:` URL로, 빌드 필요·누락 파일 목록. 실행용 페이지 안에서만 부른다 (#39) | TypeScript (자기 완결 순수 모듈, `core/runDocument.ts`) |
| 실행용 페이지 | 앱이 넘긴 작업 공간 파일로 실행 문서를 만들어 안쪽 iframe `srcdoc`에 그리고(스타일만 바뀌면 스타일만 교체), `console`·오류·링크 이동을 앱에 알린다. opaque origin이라 앱 저장소·DOM에 접근하지 못한다 (#39, ADR 0010) | `runner.html` + classic 스크립트(`src/runner/`, Vite 플러그인이 따로 묶음), 자체 CSP |
| wikiRagEngine | 앱 내장 wiki 문서 8종(`wikiSeeds.ts`)을 카테고리·키워드 연관도로 정렬하고 문자 수 예산 내 `<design_wiki>` 조립(`buildWikiContext`), 컨텍스트에 들어간 파일명·레퍼런스 호스트 목록 반환. 사용자 파일은 읽거나 쓰지 않는다 | TypeScript (순수 함수) |
| 추천 검증 | AI 후보마다 `sources`·`references`를 이번 컨텍스트의 파일명·호스트 목록과 대조해 걸러냄 | TypeScript (순수 함수, `core/`) |
| templates | `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html` 정적 보일러플레이트, ZIP용 `setup.sh`/`setup.bat`. 프로젝트는 ZIP으로만 내려받는다 (#30) | TypeScript, JSZip |
| apiKeyVault | 키 저장(기본 sessionStorage, "내 기기 기억" 시 AES-GCM 암호문을 localStorage에, 추출 불가 암호화 키를 IndexedDB에)·조회·즉시 삭제 (`data.md` "API 키 보관") | Web Storage, Web Crypto API, IndexedDB |
| AI 어댑터 | 공급사별 호출을 공통 인터페이스로 통일, SSE 스트리밍 수신, 안전 JSON 추출 | fetch, zod |
| 정적 호스팅 | 번들 배포, HTTPS, CSP 헤더, SPA 라우팅 | S3, CloudFront, ACM, Route 53 |

## 화면 배치
CodePen 편집기형 작업 공간이다. 제어 항목은 좁은 세로 패널 대신 헤더 아래 팔레트 바에 가로로 펼치고, 편집기와 프리뷰가 화면 폭 대부분을 쓴다.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ 앱 헤더: 로고 · 프로젝트명 · API 키 · [프로젝트 생성]                                        │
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

- 팔레트 바: 조화 규칙, 스와치 7색, [공유 링크 복사]만 둔다 (#41). 생성 모드 전환·출처 표시·기준색 입력은 없고, 기준색은 기본값(`#3B82F6`)이다. AI 후보·공유 팔레트를 적용한 뒤 조화 규칙을 바꾸면 색채학 팔레트로 돌아간다. [공유 링크 복사]는 키 없이 동작한다.
- 컬러 패드 (#42): 스와치를 누르면 그 아래에 직접 만든 컬러 패드가 열린다. 채도·명도 사각형(끌기, ←→ 채도·↑↓ 명도, Shift 10%), 색상 막대, HEX 입력, [완료]. 고르는 동안 바로 프리뷰·코드에 반영하고 Esc·바깥 클릭으로 닫는다. 직접 고른 색은 바꾸지 않는다. 배경을 바꾸면 직접 고치지 않은 글자 색만 다시 보정한다. 글자 색(Text·Muted)이 배경 대비 4.5:1 미만이면 스와치에 경고 아이콘, 패드에 대비 수치를 보여 준다. 조화 규칙을 바꾸면 직접 고친 색을 버린다.
- 아이콘: 이모지 대신 `components/shared/Icon`의 직접 그린 24×24 선형 SVG 아이콘을 쓴다 (새 의존성 없음, 장식용이라 보조 기술에는 감추고 버튼이 이름을 가진다) (#41).

- 프리뷰는 작업 공간 파일을 실행한 결과를 브라우저처럼 보여 준다 (#39, ADR 0010). CodePen처럼 작업 공간 파일이 곧 실행 대상이다.
  - 실행 대상 페이지: 마지막으로 활성화한 HTML 탭(어느 칸이든). 다른 파일(문서·이미지)을 열면 마지막 HTML을 계속 보여 준다. 처음에는 `preview/<카테고리>.html`이다
  - 실행 방식: 앱 번들의 실행용 페이지(`runner.html`)를 `sandbox="allow-scripts"` iframe으로 연다 (`allow-same-origin` 없음 → opaque origin). 앱은 작업 공간 파일과 실행할 HTML 경로를 `postMessage`로 넘기고, 실행용 페이지가 `core/runDocument`로 실행 문서를 만들어 안쪽 iframe에 그린다. 앱은 사용자 HTML을 파싱하지 않는다 (`DOMParser`는 Trusted Types 대상이고 앱 CSP는 정책을 허용하지 않는다). 실행 코드는 API 키 저장소·앱 화면에 닿지 못하고 외부 요청을 보낼 수 없다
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
- AI 채팅 패널: 위에서부터 패널 머리(공급사·모델, [새 대화]), 상태 안내(키 없음), 대화 목록, 입력란.
  - 대화 목록은 `role="log"`로 새 메시지를 보조 기술에 알린다. 첫 메시지는 앱의 질문 템플릿이고 [템플릿 넣기] 버튼이 붙는다.
  - 후보 추천 메시지는 후보 카드 2~3장을 세로로 쌓는다. 카드: 이름, 한 줄 요약, 스와치 7색(색 칩 + 역할·HEX 글자), [적용], [근거 보기] 펼침(추천 근거, 참고한 배색 사례 — 앱 내장 wiki 문서 이름과 사례 이름을 글로만 보여 준다, 레퍼런스 사이트 링크·검색어 복사). 적용한 카드에는 "적용됨"을 표시한다.
  - 입력란: 여러 줄 입력. Enter 보내기, Shift+Enter 줄바꿈 (한글 조합 중 Enter는 보내지 않는다). 응답을 기다리는 동안 [보내기] 대신 [중지]를 보여 준다. 남은 글자 수를 표시한다.
  - 에러는 대화 안에 안내 메시지로 넣고 [다시 시도]를 붙인다. 401은 키 설정 창도 연다.
  - 레일을 오가거나 사이드바를 접어도 대화는 유지한다 (DOM에서 빼지 않고 숨긴다).
- 너비 조절: 사이드바↔편집기, 편집기↔프리뷰 경계의 분할 바를 끌어 너비를 바꾼다. 범위는 사이드바 200~420px, 편집기 320~900px이고, 프리뷰는 항상 최소 360px을 남긴다. 공간이 모자라면 사이드바 너비를 먼저 지키고 편집기를 줄인다(사이드바를 접으면 편집기가 저장한 너비까지 다시 넓어진다). 편집기 칸 사이의 분할 바로 칸 크기도 바꾼다(칸마다 최소 120px, 저장하지 않음). 키보드(세로 바 ←/→, 가로 바 ↑/↓, 16px · Shift 64px, Home/End 최소·최대)로도 조절하고, 더블클릭하면 기본 크기로 돌아간다. 사이드바·편집기 너비는 `localStorage`에 화면 설정(개인정보 아님)으로 저장해 새로고침 후에도 유지한다. 분할 바는 `role="separator"`로 현재·최소·최대 값을 보조 기술에 알린다.
- 좁은 화면(약 1180px 미만)에서는 편집기와 프리뷰를 아래로 쌓고 분할 바를 숨긴다.
- 화면 사이 이동과 카테고리·사이드바 전환에는 View Transition을 쓰고, 동작 줄이기 설정을 따른다.

## 모듈 경계
- `core/`(colorEngine, codeExporter, wikiRagEngine, templates, apiKeyVault)는 React를 모르는 순수 모듈이다.
- `adapters/`는 AI 공급사 호출만 담당한다. 공급사 엔드포인트·헤더·응답 형식 차이는 어댑터 밖으로 새지 않는다.
- `core`와 `adapters`는 서로 직접 의존하지 않는다. "Wiki 컨텍스트 조립 → AI 호출 → 응답 검증 → ZIP 만들기" 흐름은 `hooks/`에서 조합한다.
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
    │   ├── wikiRagEngine.ts       # 앱 내장 wiki 컨텍스트 조립
    │   ├── wikiSeeds.ts           # 앱 내장 wiki 문서 8종 (화면에 보이지 않음)
    │   ├── codeExporter.ts        # CSS / SCSS / Tailwind 변환
    │   ├── workspace.ts           # 메모리 작업 공간 파일 모델 (#33)
    │   ├── editorLayout.ts        # 편집기 칸 배치 트리: 열기·옮기기·나누기·닫기 (#43)
    │   ├── paletteEdit.ts         # 컬러 패드 색 고치기 규칙·대비 경고 (#42)
    │   ├── runDocument.ts         # 작업 공간 파일 → 실행 문서(인라인 CSS·스크립트, data: 모듈). 실행용 페이지에서 부른다 (#39)
    │   ├── runProtocol.ts         # 앱 ↔ 실행용 페이지 메시지 이름·형식 (자기 완결, #39)
    │   ├── runMessages.ts         # 실행용 페이지·새 탭에서 받는 메시지 zod 스키마 (#39)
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
    │   ├── shared/                # 화면 영역을 모르는 공용 UI: Button, IconButton, Icon(SVG 아이콘), TextInput, Select,
    │   │                          #   SegmentedControl, Splitter, TreeFolder, FileIcon, Toast(짧은 안내)
    │   ├── layout/                # 앱 골격: Workspace(영역 배치·분할 바), InAppBrowserBanner
    │   ├── header/                # AppHeader, API 키 상태·설정 창·연결 테스트, ScaffoldModal(프로젝트 생성)
    │   ├── palette/               # PaletteBar(조화 규칙), 스와치, 공유 링크 복사
    │   ├── side-panel/            # 아이콘 레일·사이드바, 파일 트리(출력 파일),
    │   │                          #   AiChat(대화 목록·입력란), CandidateCard(후보 카드)
    │   ├── editor/                # CodeEditors(칸 배치 트리·분할 바), EditorPane(칸: 탭·끌어 놓기), TabMenu, CodeEditor(textarea 편집 + 구문 강조)
    │   └── preview/               # 브라우저형 프리뷰: 패널·도구 막대, RunFrame(실행용 iframe),
    │                              #   ConsolePanel(콘솔), 새 탭 프리뷰 화면
    ├── runner/                    # 실행용 페이지: runner.ts(classic 스크립트로 따로 빌드), runnerPage.ts(HTML·CSP).
    │                              #   core/runDocument·core/runProtocol만 import한다 (#39)
    └── styles/
        ├── _variables.scss        # Studio UI 디자인 토큰
        ├── _mixins.scss
        └── global.scss
```

## 주요 요청 흐름

### 1. 앱 내장 Wiki 컨텍스트
```mermaid
sequenceDiagram
  participant H as AI 채팅 훅
  participant S as wikiSeeds (앱 번들)
  participant W as wikiRagEngine
  Note over S: 앱에 들어 있는 문서 8종. 사용자 기기의 파일은 읽지 않는다
  H->>S: DEFAULT_WIKI_DOCS
  H->>W: buildWikiContext(문서, 카테고리, brief 키워드)
  W-->>H: design_wiki 블록 + 포함 파일명 + 레퍼런스 호스트 목록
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
  H->>W: buildWikiContext(앱 내장 wiki, category, brief 키워드)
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

### 4. 프로토타입 프로젝트 생성 (ZIP 내려받기)
```mermaid
sequenceDiagram
  actor U as 사용자
  participant M as ScaffoldModal
  participant H as 스캐폴딩 훅
  participant T as templates
  participant A as AI 어댑터
  participant Z as ZIP 래퍼
  Note over U,M: 키 없이도 연다. 키가 없으면 AI 요청 없이 정적 템플릿·색 토큰만 담는다
  U->>M: 프레임워크·스타일·요청 사항(키가 있을 때, 선택) 후 [생성]
  M->>H: ProjectScaffoldSpec + 요청 사항
  H->>T: 정적 템플릿 파일 목록 (색 토큰 파일은 늘 정적)
  opt 키가 있으면 (#31)
    H->>A: App · 기본 화면 스타일 · 컴포넌트 2~3개 생성 요청 (stream, <design_wiki> 포함)
    A-->>H: 받은 글자 수 / files[] (경로·import 검증)
    alt 실패 (키·한도·잘림 재시도 후·검증)
      H-->>U: 사유 + [다시 시도] · [AI 없이 내려받기]
    end
  end
  H->>Z: 템플릿 + AI 파일(같은 경로는 AI가 대신) + setup 스크립트
  Z-->>U: palettekit-starter.zip 내려받기
  H-->>U: 완료 · rationale · AI 파일 표시
```
- 생성 창은 키가 있으면 "AI 요청 사항(선택)" 입력란과 [AI로 생성] 버튼을, 없으면 [ZIP 내려받기]를 보여 준다. 생성 중에는 단계와 받은 글자 수, [중지]만 보인다. 세부 규칙은 `api.md` "프로젝트 생성 요청·처리"다 (#31).

### 5. 메모리 작업 공간 (#33, #34)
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

### 6. 실행형 프리뷰 (#39)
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
- 작업 공간은 메모리 안의 일회용이다. 출력 파일은 고치기 전까지 팔레트·카테고리에서 계산하고 저장하지 않는다. 고친 내용·새 파일·업로드만 스토어에 둔다. 새로고침·[처음 상태로]로 처음 상태가 된다 (#33, #34, ADR 0009).
- 로컬 폴더 연결을 없앴다. 앱은 사용자 기기의 파일·폴더를 읽거나 쓰지 않는다 (File System Access API 미사용). AI 근거는 앱에 들어 있는 wiki 문서 8종뿐이고 화면에는 보여 주지 않는다 (#35, ADR 0005).
- AI 채팅도 프로젝트 생성과 같은 SSE 스트리밍으로 받는다.
- 생성 모드(색채학 / AI + Wiki) 전환을 없앴다. 색채학 조화가 늘 기본이고, AI 후보나 공유 링크를 적용하면 그 팔레트가 우선한다. 조화 규칙을 바꾸면 색채학 팔레트로 돌아간다. 적용한 팔레트는 기준색에서 계산할 수 없으므로 스토어에 저장한다.
- 팀 공유는 서버 없이 주소 해시 링크로만 한다 (ADR 0001 유지). 로그인·팀 라이브러리·실시간 공동 편집이 필요해지면 ADR 0001을 다시 검토한다.
- 공유 링크는 작업 공간 주소(`/#...`)에 프리뷰 새 탭과 같은 해시 형식을 쓴다. 페이지를 처음 열 때만 읽고 `hashchange`는 듣지 않는다. 새 탭으로 열리므로 받는 쪽에 덮어쓸 작업이 없다.
- 프리뷰는 작업 공간 파일을 opaque origin 샌드박스에서 실행한다. 앱은 사용자 HTML을 파싱·렌더링하지 않고 작업 공간 파일을 `postMessage`로만 넘긴다. 실행 문서는 실행용 페이지가 만든다 (앱 CSP의 Trusted Types 때문에 앱 출처에서는 `DOMParser`를 쓸 수 없다). 서버·별도 도메인 없이 실행 코드와 API 키를 떼어 놓는다 (#39, ADR 0010). CodePen 벤치마킹과 적용 범위는 `../references/codepen-feature-analysis.md`.
- 출력 HTML은 완전한 문서이고 `../tokens.css`와 `wireframe.css`를 연결한다. 처음 실행 화면이 기존 와이어프레임과 같게 만든다. 아래 편집기의 스타일 탭에 따라 HTML 연결 코드를 바꾸지 않는다. SCSS·Tailwind용 마크업은 [프로젝트 생성] ZIP에서만 만든다 (#39).
- 새 탭 프리뷰도 실행 결과를 보여 준다. 작업 공간 탭의 실행 요청(작업 공간 파일)을 같은 출처 `BroadcastChannel`로 넘기고(메모리만, 주소·저장소에 넣지 않음), 새 탭은 받은 요청을 zod로 검증해 자기 실행용 iframe에만 넘긴다. 앱이 그리던 React 와이어프레임(`PreviewStage`)은 지운다 (#39).
- 실행 코드의 `alert`·`confirm`·`prompt`는 허용하지 않는다(`allow-modals` 미사용). 부르면 콘솔에 안내한다 (#39).
- `AIAdapter` 함수 형태 등 구현 세부는 `api.md`의 "구현 시 정할 항목"에서 정한다.

## 미정·확인 필요
- 배포·인프라 관련 미정은 `infrastructure.md`, 생성 파일 이름은 `api.md`
