import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const BASE_URL = `http://localhost:${PORT}`;
/** E2E용 API 서버. 개발 서버(3000)와 겹치지 않게 따로 띄운다 */
const API_PORT = 3100;
const API_URL = `http://localhost:${API_PORT}`;

// 빌드 결과(vite preview)를 대상으로 E2E를 돌린다. 폴더 직접 쓰기는 Chromium만 지원하므로
// 브라우저별 폴백 검증이 필요해지면 프로젝트를 추가한다 (.claude/rules/frontend.md Testing).
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // DATABASE_URL을 비워 인메모리 저장소로 띄운다 (재시작하면 회원이 사라진다).
      // 테스트마다 가입·로그인을 하므로 로그인 요청 제한을 넉넉히 둔다
      command: 'pnpm --filter api build && pnpm --filter api start',
      url: `${API_URL}/api/health`,
      reuseExistingServer: !process.env.CI,
      env: {
        PORT: String(API_PORT),
        DATABASE_URL: '',
        BCRYPT_ROUNDS: '4',
        RATE_LIMIT_CREDENTIAL_MAX: '1000',
      },
    },
    {
      command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
      url: BASE_URL,
      reuseExistingServer: !process.env.CI,
      env: { API_TARGET: API_URL },
    },
  ],
});
