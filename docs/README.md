# 설계 문서

사용자 점검을 거쳐 확정된 설계 문서다. 구현은 `승인` 상태의 문서를 기준으로 한다.

| 문서 | 내용 | 상태 | 관련 이슈 |
| --- | --- | --- | --- |
| [requirements.md](requirements.md) | 목표, 사용자, 범위, 완료 조건 | 점검 중 | |
| [architecture/system.md](architecture/system.md) | 시스템 아키텍처, 모듈 경계, 코드 구조, 주요 흐름 | 점검 중 | |
| [architecture/infrastructure.md](architecture/infrastructure.md) | 환경, AWS 정적 배포, CI/CD, CSP | 점검 중 | |
| [architecture/tech-stack.md](architecture/tech-stack.md) | 기술 스택과 선택 이유, 규칙과 다른 선택 | 점검 중 | |
| [architecture/data.md](architecture/data.md) | 도메인 타입, 데이터 위치·흐름, 사용자 데이터 보존·삭제 | 점검 중 | |
| [architecture/api.md](architecture/api.md) | AI 공급사 호출 계약, 응답 스키마, 스트리밍, 에러 처리 | 점검 중 | |
| architecture.html | 위 문서의 시각화 요약 | 미작성 | |
| prototype/index.html | 클릭 가능한 화면 프로토타입 | 미작성 | |

상태: `초안` → `점검 중` → `승인`

설계의 기준은 Markdown 문서다. `architecture.html`은 요약 뷰이므로 Markdown을 먼저 고친 뒤 맞춘다.

## 원본 설계 자료
위 Markdown 문서는 아래 HTML 설계서를 옮겨 정리한 것이다. 내용이 다르면 Markdown 문서가 기준이다.
- [architecture_design.html](architecture_design.html) — 시스템 아키텍처 및 상세 기술 설계 문서
- [prototype_design.html](prototype_design.html) — 프로토타입 상세 설계서 (화면 와이어프레임, 타입, 디렉토리, 로드맵)

## 미정 항목 모아 보기
각 문서 끝의 "미정·확인 필요" 섹션에 질문과 함께 있다. 구현 전에 확정이 필요한 주요 항목:
- 기능 우선순위(P0/P1), 기간·인원, 완료 조건 — `requirements.md`
- WCAG 보정이 4.5:1을 못 맞추는 배경 처리 — `architecture/system.md`
- 카테고리 코드값, 시딩 문서 파일명, 60-30-10 필드 매핑, 암호화 키 관리 — `architecture/data.md`
- 팔레트 추천 응답 스키마, 허용 출력 경로 — `architecture/api.md`
- React 버전 — `architecture/tech-stack.md`
- 롤백, CI 검증 단계, AWS 인증 방식, CSP 나머지 지시어 — `architecture/infrastructure.md`
