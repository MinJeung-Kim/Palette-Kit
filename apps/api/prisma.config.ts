// Prisma CLI 설정. DATABASE_URL은 apps/api/.env(커밋 금지)나 환경 변수에서 읽는다.
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env['DATABASE_URL'] ?? '' },
});
