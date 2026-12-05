# Git 규칙

## 이슈
작업 전 이슈 생성 순서는 `workflow.md`를 따른다.

### 플랫폼 확인
- `git remote get-url origin`으로 원격 저장소를 확인한다.
  - `github.com` → GitHub CLI `gh`
  - `gitlab.com` 또는 사내 GitLab 도메인 → GitLab CLI `glab`
- 원격 저장소가 없거나, CLI가 설치되지 않았거나, 인증이 안 되어 있으면(`gh auth status`, `glab auth status`) 이슈 생성을 건너뛰지 않고 사용자에게 알린다.
- 토큰을 직접 다루거나 `curl`로 API를 호출해 우회하지 않는다.

### 생성
- GitHub: `gh issue create --title "<제목>" --body-file <본문 파일> --label <라벨>`
- GitLab: `glab issue create --title "<제목>" --description "<본문>" --label <라벨>`
- 본문이 길면 임시 파일로 작성해 전달하고, 생성 후 임시 파일은 지운다.
- 생성 후 이슈 번호와 URL을 사용자에게 보고한다.

### 형식
- 제목: `<type>: <요약>` (type은 커밋 메시지와 같은 목록을 쓴다)
- 본문:
  ```md
  ## 배경
  ## 목표
  ## 범위
  - 포함:
  - 제외:
  ## 완료 조건
  - [ ]
  ## 관련 문서
  ```
- 라벨은 저장소에 이미 있는 라벨만 사용한다. 새 라벨이 필요하면 확인을 요청한다.
- 이슈에는 시크릿, 내부 접속 정보, 실제 개인정보를 넣지 않는다 (`privacy.md`).

## 브랜치
- `main`에 직접 커밋·푸시하지 않는다.
- 형식: `<type>/<이슈번호>-<설명>` (예: `feat/42-user-login`, `fix/57-token-refresh`)
- type: `feat`, `fix`, `refactor`, `docs`, `chore`

## 커밋 메시지 (Conventional Commits)
- 형식: `<type>(<scope>): <요약>`
- type: `feat`, `fix`, `refactor`, `style`, `docs`, `test`, `chore`
- 요약은 50자 이내, 명령형, 마침표 없음.
- 하나의 커밋에는 하나의 논리적 변경만 담는다.
- 본문 마지막 줄에 관련 이슈를 적는다: `Refs #<이슈번호>`

## 금지
- 사용자가 요청하지 않으면 커밋·푸시하지 않는다.
- `--force` 푸시, `--no-verify`를 사용하지 않는다.
- 아래 "커밋 금지 대상"에 해당하는 파일·정보를 커밋하지 않는다.

## 커밋 금지 대상

### 시크릿·인증 정보
- 환경 변수 파일: `.env`, `.env.*` (앱마다 있는 `.env.example`만 예외, 키 이름만 적는다)
- API 키(AI 공급사 키 포함), 토큰, 비밀번호, JWT 서명 비밀, AI 키 마스터 키, 내부 토큰. 코드, 설정 파일, 주석, 테스트 코드, Storybook 스토리, 시드 데이터 어디에도 넣지 않는다. 테스트용 키는 테스트 안에서 만든다.
- 장기 AWS 액세스 키는 만들지 않는다 (GitHub OIDC). 배포 역할 ARN·S3 버킷명·CloudFront 배포 ID는 GitHub Actions Variables/Secrets에만 두고 저장소 파일에 쓰지 않는다.
- 인증서·개인 키: `*.pem`(전송 암호화 RSA 개인키 포함), `*.key`, `*.p12`, `*.pfx`, `*.jks`, `id_rsa*`, `id_ed25519*`
- 클라우드 자격 증명: `credentials.json`, 서비스 계정 키 JSON, `.aws/`, `kubeconfig`
- 인증 토큰이 들어간 `.npmrc`, `.pypirc`

### 개인정보·운영 데이터 (`privacy.md` 참고)
- 실제 사용자 데이터가 담긴 `*.csv`, `*.xlsx`, 로그(`*.log`), DB 덤프(`*.sql`, `*.dump`)
- 실제 개인정보·API 키·사용자 폴더 경로가 보이는 스크린샷·화면 녹화

### 개발 중 생성물
- PaletteKit에서 내려받은 프로젝트 ZIP과 그 압축을 푼 폴더. 앱 저장소의 `src/`와 혼동하지 않는다.

### 로컬·개인 설정
- Claude 개인 설정: `.claude/settings.local.json`, `CLAUDE.local.md`
- IDE 개인 설정: `.idea/`, `.vscode/`의 개인 설정 (팀이 공유하는 `extensions.json` 등은 예외)
- OS 생성 파일: `.DS_Store`, `Thumbs.db`

### 빌드 산출물·캐시
- `node_modules/`, `dist/`, `build/`, `storybook-static/`, `coverage/`, `playwright-report/`, `test-results/`
- Python: `.venv/`, `__pycache__/`, `.pytest_cache/`, `.mypy_cache/`, `.ruff_cache/`
- 동영상·압축 파일 같은 대용량 바이너리는 커밋 전에 확인을 요청한다.
- lock 파일(`pnpm-lock.yaml`, `apps/ai/uv.lock`)과 Prisma 마이그레이션(`apps/api/prisma/migrations/`)은 금지 대상이 아니며 반드시 커밋한다.

## 커밋 전 확인
- `git add .`, `git add -A` 대신 파일을 지정해 스테이징한다.
- 커밋 전 `git diff --staged`로 위 금지 대상이 포함되지 않았는지 확인한다.
- 의심되는 파일·값이 있으면 커밋하지 않고 사용자에게 알린다.
- `.gitignore`에 위 패턴이 빠져 있으면 추가를 제안한다.
- 이미 커밋된 시크릿을 발견하면 즉시 사용자에게 알린다. 파일을 지워도 히스토리에 남으므로 해당 키는 폐기·재발급해야 한다. 히스토리 재작성(`rebase`, `filter-repo`)은 임의로 하지 않는다.

## PR
- 제목은 커밋 규칙과 동일하게 작성한다.
- 본문에 변경 내용, 변경 이유, 테스트 방법, 스크린샷(UI 변경 시)을 포함한다.
- 본문에 이슈를 연결한다: `Closes #<이슈번호>`. GitHub PR과 GitLab MR 모두 병합 시 이슈가 자동으로 닫힌다.
- 설계 문서가 있는 작업은 관련 `docs/` 경로를 함께 적는다.
