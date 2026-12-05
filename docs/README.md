# 설계 문서

사용자 점검을 거쳐 확정된 설계 문서다. 구현은 `승인` 상태의 문서를 기준으로 한다.

| 문서 | 내용 | 상태 | 관련 이슈 |
| --- | --- | --- | --- |
| [requirements.md](requirements.md) | 목표, 사용자, 범위, MVP(P0/P1), 완료 조건 | 승인 | #1, #17, #21, #35, #33, #34, #39, #31 |
| [architecture/system.md](architecture/system.md) | 시스템 아키텍처, 모듈 경계, 코드 구조, 주요 흐름 | 승인 | #1, #17, #21, #30, #35, #33, #34, #39, #31 |
| [architecture/infrastructure.md](architecture/infrastructure.md) | 환경, AWS 정적 배포, CI/CD(OIDC), CSP | 승인 | #1, #35, #39 |
| [architecture/tech-stack.md](architecture/tech-stack.md) | 기술 스택과 선택 이유, 규칙과 다른 선택 | 승인 | #1, #35, #39 |
| [architecture/data.md](architecture/data.md) | 도메인 타입, 기본 wiki 문서 8종, 연관도 점수, 데이터 위치·보존 | 승인 | #1, #17, #21, #35, #33, #34, #39, #31 |
| [architecture/api.md](architecture/api.md) | AI 공급사 호출 계약, 채팅·생성 응답 스키마, 스트리밍, 에러 처리 | 승인 | #1, #17, #21, #30, #35, #39, #31 |
| [architecture.html](architecture.html) | 위 문서의 시각화 요약 (브라우저로 열기) | 승인 | #1, #17, #21, #30, #35, #33, #34, #39 |
| [prototype/index.html](prototype/index.html) | 화면 프로토타입: 화면 목록 + 화면별 페이지, 페이지 간 View Transition (브라우저로 열기) | 승인 | #1, #17, #21, #35, #33, #34, #39, #31 |

상태: `초안` → `점검 중` → `승인`

설계의 기준은 Markdown 문서다. `architecture.html`은 요약 뷰이므로 Markdown을 먼저 고친 뒤 맞춘다.

## 원본 설계 자료
위 문서는 아래 자료를 하네스 형식으로 정리한 것이다. 내용이 다르면 위 문서가 기준이다.
- [architecture_design.md](architecture_design.md) — 시스템 아키텍처 및 상세 기술 설계 문서
- [prototype_design.md](prototype_design.md) — 프로토타입 상세 설계 및 구현 명세서 (화면 레이아웃, 타입, 디렉토리, 로드맵)
- [references/codepen-feature-analysis.md](references/codepen-feature-analysis.md) — CodePen 2.0 기능 분석과 실행형 프리뷰(#39) 적용 범위. 벤치마킹 자료이며 결정은 위 문서·ADR 0010이 기준이다.
- [references/color-kit.md](references/color-kit.md) — 컬러 키트(포스터 배색·업종별 3색·무드별 투톤)와 디자인 레퍼런스 사이트. 기본 wiki 문서 05~08의 원본. 외부 콘텐츠를 정리한 것이라 사내용으로만 쓴다.
- `architecture_design.html`, `prototype_design.html` — 위 두 설계서의 이전 HTML 판. AI 프롬프트 전문, 공급사 엔드포인트 표, CI 워크플로 전문처럼 `.md`에 없는 상세가 남아 있다. `.md`와 다르면 `.md`가 우선이다.

## 미정 항목 모아 보기
각 문서 끝의 "미정·확인 필요" 섹션에 질문과 함께 있다. 남은 항목은 모두 AI 연동·배포 전에 정하면 되고, Step 1(P0) 구현을 막지 않는다.
- 배포의 P0 포함 여부, 사내 접근 제한 — `requirements.md`
- dev 환경, CI 검증 단계, 롤백, 사내 접근 제한, 도메인 — `architecture/infrastructure.md`
