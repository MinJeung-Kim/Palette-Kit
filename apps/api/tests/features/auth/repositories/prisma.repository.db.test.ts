import { afterAll } from 'vitest';

import { createPrismaClient } from '../../../../src/core/prisma.js';
import { PrismaAuditLogRepository } from '../../../../src/features/audit/prisma-audit-log.repository.js';
import type { Repositories } from '../../../../src/features/auth/repositories/index.js';
import { PrismaRefreshTokenRepository } from '../../../../src/features/auth/repositories/prisma-refresh-token.repository.js';
import { PrismaUserRepository } from '../../../../src/features/auth/repositories/prisma-user.repository.js';
import { describeRepositoryContract } from './repository-contract.js';

const url = process.env['TEST_DATABASE_URL'];
if (!url) throw new Error('TEST_DATABASE_URL이 없습니다 (vitest.db.config.ts)');
const prisma = createPrismaClient(url);

afterAll(async () => {
  await prisma.$disconnect();
});

/** 계약 테스트마다 빈 테이블에서 시작한다 */
async function freshRepositories(): Promise<Repositories> {
  await prisma.$executeRaw`TRUNCATE TABLE audit_logs, refresh_tokens, users RESTART IDENTITY CASCADE`;
  return {
    userRepository: new PrismaUserRepository(prisma),
    refreshTokenRepository: new PrismaRefreshTokenRepository(prisma),
    auditLogRepository: new PrismaAuditLogRepository(prisma),
  };
}

describeRepositoryContract('prisma', freshRepositories);
