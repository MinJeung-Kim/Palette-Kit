// Prisma 클라이언트 래퍼. Prisma·pg는 이 파일과 저장소 구현에서만 쓴다 (rules/common.md "래퍼").
import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../generated/prisma/client.js';

/** PostgreSQL 연결 문자열로 Prisma 클라이언트를 만든다 */
export function createPrismaClient(databaseUrl: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
}

export type { PrismaClient };
