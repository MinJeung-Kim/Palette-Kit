# 로컬 개발 환경 셋업

## 언제 쓰나
처음 저장소를 받았거나, 새 PC에서 개발을 시작할 때.

## 사전 조건
- Node.js 20.19 이상 (권장: 현재 LTS). Node 14 같은 예전 버전에서는 Vite가 동작하지 않는다.
- 다른 프로젝트 때문에 여러 Node 버전이 필요하면 nvm-windows 등 버전 관리자를 쓴다.
- Git, GitHub CLI(`gh`) 로그인

## 절차
1. pnpm 켜기 (Node에 포함된 corepack 사용)
   ```
   corepack enable
   ```
   `package.json`의 `packageManager` 필드에 적힌 pnpm 버전이 자동으로 쓰인다.
2. 의존성 설치
   ```
   pnpm install
   ```
   `esbuild`, `@parcel/watcher`의 설치 스크립트가 막혔다는 경고는 의도된 것이다 (`package.json`의 `pnpm.ignoredBuiltDependencies`). 빌드에 필요 없다.
3. E2E용 브라우저 설치 (처음 한 번)
   ```
   pnpm exec playwright install chromium
   ```
4. 개발 서버 실행
   ```
   pnpm dev
   ```

## 확인
아래가 모두 통과하면 준비가 끝난 것이다. 작업 완료 전에도 이 순서로 실행한다 (`rules/testing.md`).
```
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
```
Storybook은 `pnpm storybook`(개발), `pnpm build-storybook`(정적 빌드)으로 확인한다.

## 실패 시
- `pnpm` 명령을 찾을 수 없음: `corepack enable`을 실행했는지, 새 터미널을 열었는지 확인한다.
- Vite 실행 시 Node 버전 오류: `node --version`이 20.19 이상인지 확인한다.
- E2E가 브라우저를 찾지 못함: 3번(`playwright install chromium`)을 실행한다.
- 4173·5173 포트가 이미 쓰이는 중: 남아 있는 미리보기·개발 서버를 끈다.
