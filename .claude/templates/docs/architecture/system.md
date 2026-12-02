# 시스템 아키텍처

## 구성도
```mermaid
flowchart LR
  User[사용자] --> FE[Frontend]
  FE --> BE[Backend]
  BE --> DB[(Database)]
```

## 구성 요소
| 구성 요소 | 역할 | 기술 |
| --- | --- | --- |

## 모듈 경계
<!-- 모듈(feature)별 책임과 허용되는 의존 방향 -->

## 코드 구조
<!-- 영역별 폴더 트리. 기본값은 .claude/rules/frontend.md, backend.md의 "디렉토리"를 따르고, 다르면 이유를 적는다 -->
```text
frontend/src/
backend/app/
```

## 주요 요청 흐름
<!-- 핵심 시나리오별 sequenceDiagram -->
```mermaid
sequenceDiagram
  participant FE as Frontend
  participant BE as Backend
  FE->>BE: 요청
  BE-->>FE: 응답
```

## 미정·확인 필요
