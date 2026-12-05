import type { AppConfig } from '../../../core/config.js';
import { createPrismaClient } from '../../../core/prisma.js';
import type { AuditLogRepository } from '../../audit/audit.repository.js';
import { InMemoryAuditLogRepository } from '../../audit/in-memory-audit-log.repository.js';
import { PrismaAuditLogRepository } from '../../audit/prisma-audit-log.repository.js';
import { InMemoryRefreshTokenRepository } from './in-memory-refresh-token.repository.js';
import { InMemoryUserRepository } from './in-memory-user.repository.js';
import { PrismaRefreshTokenRepository } from './prisma-refresh-token.repository.js';
import { PrismaUserRepository } from './prisma-user.repository.js';

export interface User {
  id: string;
  /** Normalized (trimmed, lower-case), unique */
  email: string;
  /** bcrypt hash; the salt is embedded in it */
  passwordHash: string;
  createdAt: Date;
}

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  /** Must throw `DuplicateEmailError` when the email is taken (map the unique-constraint violation). */
  create(input: { email: string; passwordHash: string }): Promise<User>;
  updatePasswordHash(id: string, passwordHash: string): Promise<void>;
  /** 회원 삭제 (탈퇴). 리프레시 토큰도 함께 지워지거나 쓸 수 없게 된다 */
  delete(id: string): Promise<void>;
}

export interface RefreshTokenRecord {
  /** SHA-256 hex of the token; the raw token is never stored */
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface RefreshTokenRepository {
  create(input: { tokenHash: string; userId: string; expiresAt: Date }): Promise<void>;
  findByTokenHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  /**
   * Must be atomic and return true only for the call that actually revoked the token
   * (`UPDATE ... SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL`).
   */
  revoke(tokenHash: string): Promise<boolean>;
  revokeAllForUser(userId: string): Promise<void>;
  /**
   * 그 회원의 토큰을 모두 지운다 (비밀번호 변경·탈퇴). 폐기가 아니라 삭제라서, 다른 기기가 옛 토큰을 보내도
   * 재사용 탐지(모든 토큰 폐기)가 아니라 "모르는 토큰"으로 거절되어 지금 기기의 새 세션이 살아남는다.
   */
  deleteAllForUser(userId: string): Promise<void>;
}

export interface Repositories {
  userRepository: UserRepository;
  refreshTokenRepository: RefreshTokenRepository;
  auditLogRepository: AuditLogRepository;
}

/** 인메모리 저장소 (개발·테스트). 재시작하면 사라진다 */
export function createInMemoryRepositories(): Repositories {
  return {
    userRepository: new InMemoryUserRepository(),
    refreshTokenRepository: new InMemoryRefreshTokenRepository(),
    auditLogRepository: new InMemoryAuditLogRepository(),
  };
}

/**
 * DB 연결 지점 (AuthBase와 같은 원칙: 이 함수와 구현 파일만 바꾸면 저장소가 바뀐다).
 * DATABASE_URL이 있으면 PostgreSQL(Prisma), 없으면 인메모리를 쓴다. 운영은 설정 단계에서 DATABASE_URL을 강제한다.
 */
export function createRepositories(config: Pick<AppConfig, 'databaseUrl'>): Repositories {
  if (!config.databaseUrl) return createInMemoryRepositories();
  const prisma = createPrismaClient(config.databaseUrl);
  return {
    userRepository: new PrismaUserRepository(prisma),
    refreshTokenRepository: new PrismaRefreshTokenRepository(prisma),
    auditLogRepository: new PrismaAuditLogRepository(prisma),
  };
}
