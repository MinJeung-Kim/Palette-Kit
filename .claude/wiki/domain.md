# 도메인

설계 기준: `docs/requirements.md`, `docs/architecture/data.md`. 타입 정의 원본은 `src/types/palettekit.ts`(구현 후)다.
이 문서는 코드를 읽을 때 필요한 용어·규칙 요약이다. 설계와 다르면 `docs/`가 기준이다.

## 용어집
| 용어 | 코드상 이름 | 의미 |
| --- | --- | --- |
| 팔레트 | `ColorPalette` | 한 번의 추천 결과. primary, secondary, accent, background, surface, textPrimary, textMuted와 선택적 `rationale`로 구성 |
| 60-30-10 배색 | — | 주조색 60%, 보조색 30%, 강조색 10% 비율 원칙. 카테고리별 매핑은 아래 "카테고리" 표 |
| 조화 규칙 | `HarmonyRule` | 기준색 HSL의 색상(H) 회전으로 팔레트를 만드는 규칙. `complementary`(H+180), `analogous`(H±30), `triadic`(H+120, H+240) |
| 생성 모드 A | 색채학 모드 | 키·폴더 없이 조화 규칙으로 즉시(오프라인) 팔레트 생성 |
| 생성 모드 B | AI + Wiki 모드 | BYOK AI에 `<design_wiki>` 컨텍스트와 키워드를 보내 팔레트·근거를 JSON으로 받음 |
| 디자인 카테고리 | `DesignCategory` | 프리뷰·생성 대상 4종: `landing`(랜딩페이지), `dashboard`(대시보드), `poster`(포스터), `mobile`(모바일 앱) |
| BYOK | — | Bring Your Own Key. 사용자가 자신의 AI API 키를 입력해 브라우저에서 공급사를 직접 호출 |
| AI 공급사 | `AIProvider` | `anthropic` \| `openai` \| `gemini` |
| 키 저장소 | `ApiKeyVault` | BYOK 키 보관 모듈. sessionStorage 기본, 선택 시 AES-GCM 암호화 후 localStorage |
| 제품 wiki | `wiki/` (사용자 폴더) | 사용자가 연결한 로컬 폴더의 디자인 규칙 Markdown 모음. `.claude/wiki/`와 다르다 |
| 시딩 | `seed` | 연결한 폴더에 `wiki/`가 없을 때 기본 문서 4종을 만들어 주는 동작 |
| Wiki 컨텍스트 | `<design_wiki>` 블록, `buildWikiContext` | 카테고리 연관도 순으로 정렬한 `wiki/*.md`를 문자 수 한도 안에서 합친 프롬프트 블록 |
| 프리뷰 토큰 | `--pk-*` CSS 변수 | 프리뷰 캔버스와 Code Exporter 출력에 쓰는 팔레트 변수 (`--pk-bg`, `--pk-primary`, `--pk-on-primary`, `--pk-on-accent` 등). SCSS `$pk-*`, Tailwind v4 `--color-brand-*`로 이름을 맞춘다 |
| 컬러 키트 기본 색 | `KIT_COLORS` (구현 시 이름 확정) | 컬러 키트의 기본 색 42개. 기준색 색상 팝업의 프리셋으로 앱에 내장한다 |
| Code Exporter | `codeExporter.ts` | 팔레트를 CSS Variables / SCSS Tokens / Tailwind(v4 `@theme` 기본, v3 config 선택)로 변환 |
| 스캐폴딩 | `ProjectScaffoldSpec`, `fsWriter.ts` | 카테고리·프레임워크·스타일링·팔레트로 로컬 폴더에 프로토타입 프로젝트 파일을 쓰는 동작 |
| 생성 파일 | `GeneratedFile` | `{ path, content }`. AI 또는 정적 템플릿이 만든 파일 하나 |
| 대상 프레임워크 | `TargetFramework` | 생성 프로젝트의 프레임워크: `react` \| `vue` \| `vanilla` |
| 대상 스타일링 | `TargetStyling` | 생성 프로젝트의 스타일 방식: `scss` \| `tailwind` \| `css` |

## 비즈니스 규칙
- 텍스트 대비: 배경(Background, Primary 등) 위 글자색은 WCAG 2.1 명도 대비 4.5:1 이상이어야 한다. 모드 A·B 결과 모두 같은 보정을 거친다: 흰색·`#0F172A` 중 대비가 큰 쪽, 그래도 미달이면 `#000000`. `textMuted`도 4.5:1 (명도 조정). 상세는 `docs/architecture/data.md` "텍스트 대비 보정".
- 60-30-10: background(+surface) 60 / primary 30 / accent 10. secondary는 비율 밖 보조 톤. 컬러 키트 3색 배색은 고정 규칙으로 7색 팔레트로 확장한다 (`data.md`).
- 오프라인 우선: API 키와 폴더 연결 없이도 모드 A, 프리뷰, 코드 복사가 동작해야 한다.
- Wiki 우선순위: `<design_wiki>`가 있으면 AI는 그 안의 색 규칙·브랜드 가이드(금지 색, 필수 메인 색)를 따라야 한다.
- 컨텍스트 한도: Wiki 컨텍스트는 문자 수 예산(설계 예시 24,000자) 안에서 연관도 높은 문서부터 넣고, 넘치면 이후 문서는 제외한다. `wiki/`가 없으면 빈 컨텍스트로 모드 B를 진행한다.
- 연관도 점수: 파일명에 카테고리 포함 +10, 본문에 포함 +5 (설계 예시).
- AI 생성 범위: AI는 `src/App.tsx`(Vue는 `App.vue`), `src/styles/_theme.scss`, 핵심 컴포넌트 2~3개만 만든다. `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`은 앱 내장 정적 템플릿이 만든다.
- 키 필요 기능: AI + Wiki 추천은 API 키가 있어야 활성화된다. 프로토타입 생성은 키 없이도 되며, 이때는 AI 파일 없이 정적 템플릿과 색 토큰만 만든다.
- 인앱 브라우저(카카오톡·슬랙 등)로 접속하면 외부 브라우저(Chrome·Edge) 열기 안내 배너를 띄운다.
- AI 응답 형식: `{ projectName, rationale(한국어), files: [{ path, content }] }` JSON만 허용. 외부 UI·아이콘 라이브러리 import 금지, 인라인 SVG만 사용.
- 포스터 카테고리는 웹 내비게이션 대신 A4 비율(1 / 1.414) 단일 레이아웃 + `@media print`로 만든다.
- 시딩은 `wiki/`가 없을 때만 한다. 사용자가 고친 `wiki/` 문서를 덮어쓰지 않는다.

### 카테고리별 레이아웃·배색
| 카테고리 | 와이어프레임 | 60% | 30% | 10% |
| --- | --- | --- | --- | --- |
| `landing` | GNB, 2단 히어로(헤드라인+CTA), 3열 피처 카드, 하단 배너 | 라이트/다크 배경 | 카드 서피스 | 히어로 CTA |
| `dashboard` | 좌측 사이드바, KPI 카드 4종, 바·라인 차트, 상태 배지 테이블 | 캔버스 배경 | 사이드바·위젯 패널 | 활성 탭·차트 포인트 |
| `poster` | 대형 타이포, 기하 도형·그리드, 하단 메타 정보, A4·A3 비율(1 : 1.414) | 과감한 베이스 컬러 | 보색·대비 그래픽 블록 | 핵심 타이틀 |
| `mobile` | 상태바, 앱바, 가로 스크롤 카드, 리스트 피드, 하단 4탭 바 (375×812 프레임) | 스크린 배경 | 카드·탭바 | FAB |

## 상태 전이
- 폴더 연결: `미연결` → (`showDirectoryPicker` 성공) → `연결됨` → (`wiki/` 없음) → `시딩 완료`. 미지원 브라우저는 `ZIP 폴백` 상태로 고정.
- 키 설정: `없음` → `세션 저장` ↔ `기기 기억(암호화)` → (즉시 삭제) → `없음`. 401이면 `재입력 필요`로 전환.
- AI 생성: `대기` → `스트리밍 중`(진행률 표시) → `검증` → `완료` | `오류`(401·429·파싱 실패·잘림).

## 미정
남은 미정 항목은 `docs/README.md`의 "미정 항목 모아 보기"에 있다. 해당 코드를 구현하기 전에 확정을 요청한다.

## 추가 예정
- `wiki/09-mobile-ui.md`: 모바일 앱 UI 배색 규칙 기본 문서. 원본 자료를 받으면 작성한다 (`docs/architecture/data.md`).
