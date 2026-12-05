# 결정 기록 (ADR)

되돌리기 어렵거나 이유를 모르면 바꾸고 싶어지는 설계 결정을 기록한다.

## 작성 방법
- [0000-template.md](0000-template.md)를 복사해 `NNNN-kebab-case-title.md`로 만든다. 번호는 순서대로 증가한다.
- 결정을 뒤집을 때는 기존 문서를 지우지 않고 상태를 `대체됨(NNNN)`으로 바꾼 뒤 새 문서를 쓴다.

## 목록
| 번호 | 제목 | 상태 |
| --- | --- | --- |
| 0001 | [Zero-Backend + BYOK 구조](0001-zero-backend-byok.md) | 대체됨(0011) |
| 0002 | [BYOK API 키의 브라우저 저장 예외](0002-api-key-browser-storage.md) | 대체됨(0011) |
| 0003 | [프론트엔드 디렉토리 구조와 스택 조정](0003-frontend-structure-and-stack.md) | 채택 |
| 0004 | [GitHub OIDC로 AWS 배포 인증](0004-github-oidc-deploy.md) | 채택 |
| 0005 | [디자인 레퍼런스·컬러 키트를 wiki 지식으로 제공](0005-design-references-as-wiki.md) | 채택 |
| 0006 | [편집기형 작업 공간과 앱 소유 프리뷰](0006-editor-workspace-and-preview.md) | 대체됨(0009 편집기, 0010 프리뷰) |
| 0007 | [API 키 보관 전용 출처 분리 (추후 강화안)](0007-key-vault-origin-isolation.md) | 대체됨(0011) |
| 0008 | [로컬 폴더 연결 제거와 앱 내장 wiki](0008-no-local-folder-builtin-wiki.md) | 채택 |
| 0009 | [메모리 작업 공간과 편집 가능한 편집기](0009-memory-workspace-editable-editor.md) | 채택 |
| 0010 | [실행형 프리뷰: opaque origin 샌드박스에서 작업 공간 실행](0010-run-preview-sandbox.md) | 채택 |
| 0011 | [서버 구조 전환: NestJS API · Python AI 서버 · 회원 · 디자인팀 에이전트](0011-server-architecture-accounts-agents.md) | 채택 |
