---
name: project-architect
description: 새 프로젝트를 시작하거나 프로젝트 루트에 docs/가 없는 상태에서 기획·기능 구현을 요청받았을 때 사용한다. 핵심 요구사항을 인터뷰로 확인하고, .claude/templates/docs/를 기반으로 요구사항·아키텍처 문서, 시각화 문서(docs/architecture.html), 프로토타입을 만들고 .claude/CLAUDE.md의 프로젝트 정보를 채운다. 설계 승인 후에는 rules·settings.json을 승인된 기술 스택에 맞게 동기화한다. 이미 승인된 설계의 기술 스택이 바뀌어 rules를 맞춰야 할 때도 사용한다.
---

# 프로젝트 킥오프: 인터뷰 → 설계 문서 → 시각화

`rules/workflow.md`의 1~4단계(의도 파악 → 이슈 → 설계·프로토타입 → 사용자 점검)를 신규 프로젝트에 맞춰 구체화하고, 승인된 설계에 맞게 하네스(`.claude/` 규칙·권한)를 동기화하는 절차다.
아래 단계를 순서대로 수행한다. 사용자 승인 전에는 구현 코드를 작성하지 않는다.

## Step 1. 사전 인터뷰
아래 6가지 질문을 **한 메시지에 모아** 묻는다. 답하기 쉽도록 질문마다 예시 선택지를 붙인다.
사용자가 이미 대화에서 답한 항목은 다시 묻지 않고 파악한 내용을 적어 확인만 받는다.

1. **서비스 형태·목적** — 어떤 서비스이며 어떤 문제를 해결하나요? (예: 사내 도구·대시보드, B2C 웹앱, 커머스, API 서버)
2. **핵심 사용자·규모** — 주요 사용자와 예상 사용자·트래픽 규모는? (예: 사내 임직원 50명, 일 방문자 1만 명)
3. **MVP 범위** — 첫 출시에 꼭 필요한 기능 3~5개와, 이번에 **하지 않을** 것은?
4. **기술 스택·인프라** — 정해진 스택·클라우드가 있나요? (없으면 "추천해 줘". 기본값은 `rules/` 아래 영역별 문서)
5. **데이터·보안 요구사항** — 개인정보 처리, 권한 제어(RBAC), 감사 로그, 대용량 조회 등 고려할 조건은?
6. **기간·인원·완료 조건** — 목표 기간과 투입 인원, 그리고 "완료"로 볼 기준은? (예: 1인 4주, 3명 8주)

- 답변을 받기 전에는 문서를 만들지 않는다.
- 답변을 5줄 이내로 요약해 맞는지 확인받는다. 비어 있거나 모호한 답은 추측하지 않고 `미정`으로 두거나 다시 묻는다.

## Step 2. 이슈 생성
- `rules/workflow.md` 2단계와 `rules/git.md`의 "이슈" 섹션을 따른다. 제목 예: `docs: <프로젝트명> 초기 설계`.
- 원격 저장소가 아직 없으면 그 사실을 알리고, 저장소를 먼저 만들지 이슈 없이 설계를 진행할지 사용자에게 묻는다.

## Step 3. 설계 문서 생성
`docs/`가 없으면 `.claude/templates/docs/`를 프로젝트 루트 `docs/`로 복사한 뒤 채운다.
작성 기준(Mermaid 사용, `미정` 표기, 해당 없음 처리)은 `rules/workflow.md` 3단계를 따른다.

> 전역 설치(`~/.claude/skills/`)로 실행되어 `.claude/templates/`나 `.claude/rules/`가 없는 프로젝트라면, 아래 표의 파일 구성과 섹션을 그대로 따라 문서를 직접 만든다.
> 다이어그램은 Mermaid, 정해지지 않은 값은 `미정`, `architecture.html`은 외부 리소스 없이 단일 파일로 만들되 Mermaid만 버전을 고정한 CDN으로 불러온다.
> 이 경우 3-4는 프로젝트 루트에 `CLAUDE.md`를 새로 만들어 개요·스택·폴더 구조와 `docs/` 참조 규칙을 적는다.

### 3-1. 원본 문서 (Markdown) — 설계의 기준
| 문서 | 인터뷰 근거 | 채울 내용 |
| --- | --- | --- |
| `docs/requirements.md` | 1, 2, 3, 5, 6 | 목표, 사용자·규모, 범위·비범위, MVP 기능(P0/P1), 비기능 요구사항, 제약, 마일스톤, 완료 조건 |
| `docs/architecture/tech-stack.md` | 4 | 기술 선택 이유와 검토한 대안 (ADR 형식 표) |
| `docs/architecture/system.md` | 1, 3 | 구성도, 구성 요소, 모듈 경계, 코드 구조, 핵심 시나리오 2개 이상의 시퀀스 |
| `docs/architecture/data.md` | 3, 5 | ERD, 개인정보 항목, 보존·삭제 정책 |
| `docs/architecture/api.md` | 3 | 주요 엔드포인트, 공통 응답·에러 형식 |
| `docs/architecture/infrastructure.md` | 2, 4 | 환경, 배포, 모니터링 (규모에 맞게 간단히) |

### 3-2. 시각화 문서 `docs/architecture.html` — 점검용 한눈에 보기
- 템플릿: `.claude/templates/docs/architecture.html`. 레이아웃·스타일은 바꾸지 않고 내용만 채운다.
- 3-1 문서의 **요약 뷰**다. 새로운 결정을 이 파일에만 적지 않는다. 내용이 다르면 Markdown 문서가 기준이다.
- 섹션: 요약·핵심 지표 카드, 기술 스택(ADR), 시스템 아키텍처, 핵심 시퀀스, ERD·API 규약, 코드 구조·의존성 원칙, 로드맵.
- Mermaid 다이어그램은 3-1 문서의 코드를 그대로 옮긴다.

### 3-3. 프로토타입 `docs/prototype/index.html`
- 화면이 있는 프로젝트만 만든다. 규칙은 `rules/workflow.md`의 "프로토타입"을 따른다.
- API 서버처럼 화면이 없으면 만들지 않고 `docs/README.md`에 "해당 없음"으로 표시한다.

### 3-4. 프로젝트 지침 `.claude/CLAUDE.md`
- 새 `CLAUDE.md`를 만들지 않는다. 기존 `.claude/CLAUDE.md`의 아래 섹션만 인터뷰 결과로 교체한다.
  - `Project Overview` — 2~3줄
  - `Tech Stack` — 확정된 스택 (상세는 rules 문서 링크 유지)
  - `Directory Guide` — 확정된 폴더 구조
- rules·`settings.json`은 이 단계에서 고치지 않는다. 설계 승인 후 Step 5에서 맞춘다.

## Step 4. 사용자 점검 요청
`rules/workflow.md` 4단계 형식으로 보고한다.
- 작성·수정한 파일 경로
- 핵심 결정 요약 (3~5줄)
- `미정` 항목과 확인할 질문
- 여는 방법: `docs/architecture.html`, `docs/prototype/index.html`을 브라우저에서 파일로 연다
  (다이어그램은 인터넷 연결 시 렌더링되고, 오프라인에서는 Mermaid 코드가 그대로 보인다)

- 기술 스택·폴더 구조가 rules 기본값과 다르면, 승인 후 Step 5에서 rules를 맞춘다는 것과 영향받을 파일 목록을 함께 알린다.

승인되면 `docs/README.md`의 상태를 `승인`으로 바꾸고 Step 5로 넘어간다.
설계가 바뀌면 Markdown 문서를 먼저 고치고 `docs/architecture.html`을 다시 맞춘다.

## Step 5. 하네스 동기화 (설계 승인 후)
승인된 설계와 하네스(`.claude/`)의 규칙이 서로 다른 지시를 하지 않도록 맞춘다.
설계가 rules 기본값과 같으면 "변경 없음"으로 보고하고 끝낸다.
킥오프 이후 설계 변경으로 스택·구조가 바뀔 때도 이 절차를 쓴다.

### 5-1. 충돌 찾기
- 기준: 승인된 `docs/architecture/tech-stack.md`, `docs/architecture/system.md`의 코드 구조, `docs/requirements.md`.
- 점검 대상:
  - `.claude/CLAUDE.md` — Project Overview, Tech Stack, Directory Guide, 먼저 읽을 문서 목록
  - `.claude/rules/*.md` — 영역별 스택·명령어·디렉토리·라이브러리 규칙, 그리고 다른 문서에 섞인 스택 전용 문장 (예: `git.md`의 ignore·lock 파일, `security.md`·`privacy.md`의 해시 라이브러리, 환경 변수 접두사)
  - `.claude/settings.json` — 패키지 매니저·빌드·테스트·린트 명령 허용, 위험 명령 차단
  - `.claude/commands/*.md` — 특정 스택을 전제한 확인 항목
- 기존 스택의 고유 이름(언어, 프레임워크, 패키지 매니저, ORM, 마이그레이션·테스트·린트 도구)으로 `.claude/` 전체를 검색해 빠진 곳이 없게 한다.
- 쓰지 않게 된 영역(예: 백엔드 없음)의 rules 문서와 관련 권한도 대상에 넣는다.

### 5-2. 변경 계획 확인받기
파일별로 아래 형식으로 보여주고 **한 번에 확인**받는다. 확인 전에는 파일을 고치지 않는다.

```md
### rules/backend.md — 전면 재작성 (Python/FastAPI → Java/Spring Boot)
- Tech Stack: Python 3.13, uv, FastAPI… → Java 21, Gradle, Spring Boot…
- Commands: `uv run pytest -v` → `./gradlew test`
- 유지: 계층 책임, API 설계 원칙, 로깅 원칙 (표현만 새 스택에 맞춤)
- 삭제: python-socketio 규칙 (실시간 통신 범위 밖)

### settings.json
- allow 제거: `uv sync`, `uv run pytest:*` …
- allow 추가: `./gradlew build`, `./gradlew test:*` …
- deny 교체: `uv run alembic downgrade:*` → `./gradlew flywayClean:*`
```

- "삭제" 항목은 이유를 붙인다. 쓰지 않는 영역의 rules 문서를 지우는 것도 여기서 확인받는다.
- 사용자가 일부만 승인하면 승인된 항목만 반영한다.

### 5-3. 반영 원칙
- **섹션 구조를 유지한다.** 기존 문서의 제목 순서(Tech Stack, Commands, 네이밍, 디렉토리, 계층 책임, API 설계, 데이터베이스, 설정, Testing, 로깅 등)를 그대로 두고 내용을 새 스택으로 바꾼다.
- **스택과 무관한 원칙은 유지한다.** 래퍼 함수 사용, `any`류 타입 금지, 계층 분리, 응답에 ORM 모델 직접 노출 금지, 시크릿·개인정보 규칙 같은 원칙은 새 스택의 용어로만 바꿔 쓴다.
- **추측하지 않는다.** 버전, 빌드 도구, 라이브러리가 설계 문서에 없으면 지어내지 않고 `미정`으로 두거나 사용자에게 묻는다. 존재하지 않는 명령어·옵션을 쓰지 않는다.
- **새 라이브러리는 확인받은 것만 넣는다** (`CLAUDE.md`의 Do Not).
- `settings.json`은 새 스택의 빌드·테스트·린트·타입 검사 명령만 허용하고, 데이터 손실 위험이 있는 명령(마이그레이션 롤백·초기화 등)은 deny에 둔다. `.env*`·시크릿 차단과 `git push --force`, `rm -rf` 차단은 그대로 둔다.
- 쓰지 않는 영역의 rules 문서를 지우면 `CLAUDE.md`의 "먼저 읽을 문서" 목록과 `settings.json` 권한도 함께 정리한다.
- `templates/`와 `wiki/`의 예시 내용은 고치지 않는다. 스택 결정 자체는 5-5의 ADR로 남긴다.

### 5-4. 검증
- 5-1의 기존 스택 이름으로 다시 검색해 남은 곳이 없는지 확인한다. 여러 언어를 예시로 나열한 문장(예: `common.md`의 타입 규칙)은 남아도 된다.
- `settings.json`이 올바른 JSON인지 확인한다.
- `CLAUDE.md`의 `@rules/...` 참조가 모두 실제 파일을 가리키는지 확인한다.

### 5-5. 기록·보고
- 기본 스택과 다른 선택을 `wiki/decisions/`에 ADR로 남긴다 (`0000-template.md` 사용, 기존 번호 다음 번호).
- 변경 파일 목록, 파일별 핵심 변경, `미정`으로 남긴 항목을 보고한다.
- 변경은 Step 2의 이슈 작업으로 커밋한다 (`rules/git.md`).

> 전역 설치로 실행되어 `.claude/rules/`가 없는 프로젝트에서는 5-1~5-4를 건너뛰고, 루트 `CLAUDE.md`가 승인된 설계와 맞는지만 확인한다.
