# AI 서버 규칙

적용 대상: `apps/ai/` 하위 작업. 디자인팀 에이전트(LangGraph)를 돌리는 상태 없는 내부 서버다 (#50, ADR 0011). 계약은 `docs/architecture/api.md`의 "API 서버 ↔ AI 서버"와 "요청 구성".
아래 스택에 없는 라이브러리는 확인 없이 추가하지 않는다.

## Tech Stack
| 항목 | 내용 |
| --- | --- |
| 언어 | Python (버전은 `apps/ai/.python-version`) |
| 패키지·가상 환경 | uv (`pyproject.toml`, `uv.lock` 커밋) |
| 웹 프레임워크 | FastAPI + uvicorn (SSE 스트리밍) |
| 에이전트 | LangGraph |
| 모델 호출 | `langchain-anthropic`, `langchain-openai`(OpenAI·OpenAI 호환 `base_url`), `langchain-google-genai` |
| 검증 | pydantic v2 |
| 테스트·검사 | pytest, ruff(린트·포맷), mypy(strict), `httpx2`(FastAPI 테스트 클라이언트용, 테스트 전용) |

## Commands
`uv`가 PATH에 없으면 `python -m uv`로 바꿔 쓴다.

| 작업 | 명령 (`apps/ai/`에서) |
| --- | --- |
| 의존성 설치 | `uv sync` |
| 개발 서버 | `uv run uvicorn palettekit_ai.main:create_app_from_env --factory --reload --port 8000` (`.env`의 `INTERNAL_TOKEN` 필요) |
| 테스트 | `uv run pytest` |
| 린트·포맷 검사 | `uv run ruff check .` · `uv run ruff format --check .` |
| 타입 검사 | `uv run mypy src tests` |

## 디렉토리
- `src/palettekit_ai/main.py` — FastAPI 앱 조립
- `api/` — 라우터(`/internal/*`), 내부 인증 의존성
- `graphs/` — LangGraph 그래프 (팔레트, 프로젝트 생성)
- `agents/` — 역할별 노드와 프롬프트 (아트 디렉터, 컬러 디자이너, UI 디자이너·프론트 개발자, 접근성 검수)
- `models/` — 연결 종류별 채팅 모델 생성 (공급사 차이는 여기서만)
- `wiki/` — `packages/wiki` 문서 읽기, 연관도 점수, `<design_wiki>` 조립
- `schemas/` — pydantic 모델 (요청·응답·에이전트 출력). `packages/contracts`의 zod 스키마와 같은 모양을 유지하고, 바꾸면 함께 고친다
- `tests/` — `src` 구조 미러링

## 원칙
- 상태 없음: DB·디스크·캐시에 요청 데이터(키, 대화, 요청 사항, 응답)를 남기지 않는다. 키는 요청이 끝날 때까지만 메모리에 둔다.
- 내부 전용: 모든 `/internal/*`는 `X-Internal-Token`을 검사한다. 외부에 열지 않는다.
- 공급사 호출은 `models/`의 팩토리로만 만든다. 다른 모듈에서 공급사 SDK·HTTP를 직접 부르지 않는다.
- 회원이 넣은 OpenAI 호환 `base_url`은 API 서버와 같은 SSRF 규칙(https만, 사설·내부 대역 거부, 검사한 IP로만 연결)으로 다시 검사한다.
- AI 출력은 신뢰하지 않는 입력이다: 안전 JSON 추출 → pydantic 검증을 통과한 값만 다음 노드·응답에 쓴다. 대비 계산은 모델이 아니라 코드(WCAG 공식)로 한다.
- 되돌리기 상한(팔레트 2번, 생성 1번)을 넘으면 `REVIEW_FAILED`로 끝낸다. 검수를 통과하지 못한 결과를 내보내지 않는다.
- 진행 이벤트(`progress`)에는 역할과 받은 글자 수만 넣는다. 응답 원문을 이벤트·로그로 내보내지 않는다.

## 타입·스타일
- 모든 함수에 타입 힌트를 단다. `Any`로 타입 오류를 덮지 않는다 (`common.md`). 외부 입력은 pydantic으로 좁힌다.
- 모듈·함수 이름 `snake_case`, 클래스 `PascalCase`, 상수 `UPPER_SNAKE_CASE`. 주석·독스트링은 한국어.
- 포맷은 ruff format을 따른다.

## 로깅
- 표준 `logging`을 JSON으로 쓴다. 요청 id, 그래프 이름, 역할, 연결 종류, 모델, 글자 수, 소요 시간 같은 메타 정보만 남긴다.
- 기록 금지: 키, 내부 토큰, 프롬프트·대화·요청 사항·wiki 본문·AI 응답 본문.

## Testing
- 공급사 호출은 가짜 채팅 모델로 대체한다. 실제 공급사·실제 키를 테스트·CI에 쓰지 않는다.
- 그래프는 역할 순서, 되묻기 상한, 검수 되돌리기 상한, 잘림 재시도, 출력 검증 실패를 테스트한다.
- 비정상 출력(코드 펜스, 잘린 JSON, 스키마 위반, 허용 밖 경로)을 테스트한다.
