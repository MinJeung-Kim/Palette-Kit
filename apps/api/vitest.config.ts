import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// Nest의 DI는 데코레이터 메타데이터가 필요해 테스트도 SWC로 변환한다 (rules/backend.md)
export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // DB가 필요한 테스트는 `pnpm test:db`로 따로 돌린다
    exclude: ['tests/**/*.db.test.ts', 'node_modules/**'],
  },
});
