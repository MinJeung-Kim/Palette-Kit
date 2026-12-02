# 데이터 아키텍처

DB가 없다. 이 문서는 **도메인 타입**, **데이터가 머무는 위치(메모리·브라우저 저장소·사용자 로컬 폴더·AI 공급사)**, **보존·삭제**를 다룬다.

## 데이터 모델 (ERD)
설계 문서의 TypeScript 타입 간 관계다. 테이블이 아니라 메모리상 객체다.
```mermaid
erDiagram
  PROJECT_SCAFFOLD_SPEC ||--|| COLOR_PALETTE : uses
  PROJECT_SCAFFOLD_SPEC ||--o{ GENERATED_FILE : produces
  WIKI_DOC }o--|| PROJECT_SCAFFOLD_SPEC : "context for"
  COLOR_PALETTE {
    string primary
    string secondary
    string accent
    string background
    string surface
    string textPrimary "WCAG 보정"
    string textMuted
    string rationale "AI 추천 시에만"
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
type DesignCategory = 'landing' | 'dashboard' | 'poster' | 'mobile'; // 코드값 미정 (아래 참고)
type TargetFramework = 'react' | 'vue' | 'vanilla';
type TargetStyling = 'scss' | 'tailwind' | 'css';
type AIProvider = 'anthropic' | 'openai' | 'gemini';
type HarmonyRule = 'complementary' | 'analogous' | 'triadic';
```

## 엔티티 설명
| 엔티티 | 설명 | 주요 제약 |
| --- | --- | --- |
| `ColorPalette` | 한 번의 추천 결과. 프리뷰·코드 변환·스캐폴딩의 입력 | 모든 색은 `#RRGGBB` HEX로 검증. `textPrimary`는 배경 대비 4.5:1 이상. AI가 준 값은 zod 검증 후 사용 |
| `ProjectScaffoldSpec` | 프로젝트 생성 요청 스펙 | `category`·`framework`·`styling`은 열거형 값만 허용 |
| `GeneratedFile` | 생성할 파일 하나 (정적 템플릿 또는 AI) | `path`는 상대 경로만, `..`·절대 경로 거부, 허용 출력 루트 밖 거부 |
| `WikiDoc` | 스캔한 `wiki/*.md` 문서와 연관도 점수 | 컨텍스트 조립용 메모리 객체. 저장하지 않음 |
| 조화 규칙 | 기준색 HSL의 H 회전 | 보색 H+180, 유사색 H±30, 3원색 H+120·H+240 |

### 프리뷰·코드 토큰 매핑
| 팔레트 필드 | CSS 변수 | SCSS 변수 | Tailwind `colors.brand` |
| --- | --- | --- | --- |
| background | `--pk-bg` | `$pk-bg` | `bg` |
| surface | `--pk-surface` | `$pk-surface` | `surface` |
| primary | `--pk-primary` | `$pk-primary` | `primary` |
| (primary 위 글자색) | `--pk-on-primary` | — | — |
| accent | `--pk-accent` | `$pk-accent` | `accent` |
| textPrimary | `--pk-text` | — | — |

설계 예시에 없는 칸(`—`)과 secondary·textMuted의 변수 이름은 `미정`이다.

### 시딩 기본 Wiki 문서
| 파일 | 내용 | 연관 카테고리 |
| --- | --- | --- |
| `01-…md` | 60-30-10 배색 비율, 고채도 남용 방지, 명도 대비(WCAG) 원칙, 다크/라이트 명도 계층 | 공통 |
| `02-…md` | SaaS 대시보드·데이터 시각화 팔레트, 시맨틱 상태 색(성공·경고·오류) | 대시보드 |
| `03-…md` | 랜딩페이지 히어로 대비, CTA 시인성을 높이는 보색 배치 | 랜딩페이지 |
| `04-…md` | 포스터·인쇄물 고대비 배색과 타이포그래피 | 포스터 |

파일명은 설계 문서끼리 달라 `미정`이다 (아래 참고).

## 데이터 흐름
```mermaid
flowchart LR
  Input[사용자 입력<br/>기준색 · 키워드 · 커스텀 프롬프트] --> Mem[메모리<br/>Zustand · 컴포넌트 상태]
  Key[API 키 입력] --> Vault[apiKeyVault]
  Vault --> SS[(sessionStorage)]
  Vault -. "기억하기 선택 시<br/>AES-GCM" .-> LS[(localStorage)]
  WikiFS[(로컬 wiki/*.md)] -- 읽기 --> Mem
  Mem -- "프롬프트 + design_wiki" --> LLM[선택한 AI 공급사]
  Vault -- 인증 헤더 --> LLM
  LLM -- "팔레트 · files[]" --> Mem
  Mem -- 경로 검증 후 쓰기 --> OutFS[(로컬 생성 폴더)]
  Mem -. 미지원 브라우저 .-> Zip[ZIP 다운로드]
  Mem -- 복사 --> Clip[클립보드]
```

| 데이터 | 생성 | 머무는 곳 | 외부 전송 |
| --- | --- | --- | --- |
| 팔레트·카테고리·생성 모드 | 사용자·엔진·AI | 메모리 (Zustand) | AI 요청 시 기준색·카테고리만 |
| API 키 | 사용자 입력 | `sessionStorage`, 선택 시 암호화 `localStorage` | 선택한 공급사에만 (헤더) |
| `wiki/` 본문 | 사용자 로컬 파일 | 로컬 폴더, 조립 중 메모리 | `<design_wiki>`로 선택한 공급사에만 |
| 커스텀 프롬프트·키워드 | 사용자 입력 | 메모리 | 선택한 공급사에만 |
| 폴더 핸들·경로 | 폴더 선택 | 메모리 | 보내지 않음 |
| AI 응답·생성 코드 | AI 공급사 | 메모리 → 로컬 폴더 또는 ZIP | 보내지 않음 |

## 개인정보 항목
앱은 개인정보를 수집하지 않는다. 아래는 개인정보가 섞일 수 있는 사용자 데이터다 (`../../.claude/rules/privacy.md`).

| 항목 | 저장 위치 | 암호화 | 화면 마스킹 |
| --- | --- | --- | --- |
| AI API 키 | `sessionStorage` / 선택 시 `localStorage` | `localStorage`는 AES-GCM 필수, `sessionStorage`는 평문 | 마스킹 (예: `sk-...abcd`) |
| `wiki/` 본문 | 사용자 로컬 폴더 (앱은 메모리만) | 해당 없음 | 해당 없음 |
| 커스텀 프롬프트 | 메모리 | 해당 없음 | 해당 없음 |
| 로컬 폴더 경로 (OS 사용자명 포함 가능) | 메모리 (핸들) | 해당 없음 | 폴더명 수준으로 축약 |

## 보존·삭제 정책
| 데이터 | 보존 | 삭제 시점 |
| --- | --- | --- |
| API 키 (세션) | 탭이 열려 있는 동안 (새로고침 유지) | 탭·창 종료, [키 즉시 삭제] |
| API 키 (기기 기억) | 사용자가 지울 때까지 | [키 즉시 삭제] — 모든 저장 위치와 암호화 키 함께 삭제 |
| `wiki/` 본문·AI 응답·생성 결과 | 메모리 | 폴더 연결 해제, 탭 종료 |
| 로컬 폴더의 `wiki/`·생성 파일 | 사용자 소유 | 앱이 삭제하지 않음 |
| AI 공급사로 보낸 데이터 | 각 공급사 정책을 따름 | 앱에서 제어 불가 |

## 미정·확인 필요
- 미정: 카테고리 코드값 — `landing-page`·`mobile-app`(아키텍처 문서) vs `landing`·`mobile`(프로토타입 문서) 중 무엇으로 할까요?
- 미정: 시딩 문서 파일명·주제 — 아키텍처 문서(`01-color-harmony-rules.md`, `02-saas-dashboard-colors.md`, `03-landing-cta-conversion.md`, `04-poster-editorial-trends.md`)와 프로토타입 문서(`01-color-rules.md`, `02-ui-dashboard.md`, `03-landing-conversion.md`, `04-poster-typography.md`) 중 무엇으로 할까요? 모바일 앱 전용 문서도 추가할까요?
- 미정: 60-30-10과 팔레트 필드 매핑 — 타입 주석은 primary=30%, 카테고리 표는 30%=카드 서피스다. `secondary`의 역할도 정해 주세요.
- 미정: `textMuted`도 4.5:1을 적용할지, 계산 방법은 무엇인지
- 미정: 토큰 매핑의 빈 칸과 secondary·textMuted 변수 이름
- 미정: Web Crypto 암호화 키 생성·보관 방식 — 같은 출처의 IndexedDB에 추출 불가(non-extractable) 키를 두는 방식 등. 설계에 없어 확정이 필요하다.
- 미정: Wiki 컨텍스트 문자 수 예산 — 설계 예시는 24,000자. 공급사·모델별로 다르게 할까요?
