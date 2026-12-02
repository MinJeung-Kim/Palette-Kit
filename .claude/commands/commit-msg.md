---
description: 변경사항 기반 커밋 메시지 제안 (커밋은 하지 않음)
---

`git diff --staged`(없으면 `git diff`)를 읽고 `.claude/rules/git.md`의 Conventional Commits 형식으로 커밋 메시지 후보 3개를 제안해줘. 커밋은 실행하지 마.

변경사항에 `git.md`의 "커밋 금지 대상"(시크릿, 개인정보, 로컬 설정, 빌드 산출물)이 포함되어 있으면 메시지보다 먼저 해당 파일·줄을 경고해줘.
