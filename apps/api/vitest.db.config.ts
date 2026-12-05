import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// DB가 필요한 테스트(저장소 계약의 Prisma 구현). 로컬 Compose 또는 CI 서비스 컨테이너의 테스트 DB를 쓴다.
// 개발 DB를 건드리지 않도록 TEST_DATABASE_URL이 없으면 기본 테스트 DB 이름(palettekit_test)을 쓴다.
const DEFAULT_TEST_DATABASE_URL = 'postgresql://palettekit@localhost:5432/palettekit_test';

export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    environment: 'node',
    include: ['tests/**/*.db.test.ts'],
    // 테이블을 비우며 돌기 때문에 파일 사이 병렬 실행을 막는다
    fileParallelism: false,
    env: { TEST_DATABASE_URL: process.env['TEST_DATABASE_URL'] ?? DEFAULT_TEST_DATABASE_URL },
  },
});
