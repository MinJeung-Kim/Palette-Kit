import type { RefreshTokenRecord, RefreshTokenRepository } from './index.js';

/**
 * Demo `RefreshTokenRepository` that keeps tokens in process memory (lost on restart).
 * Expired rows are never purged here; a real table needs a periodic cleanup job.
 */
export class InMemoryRefreshTokenRepository implements RefreshTokenRepository {
  private readonly recordsByHash = new Map<string, RefreshTokenRecord>();

  async create({
    tokenHash,
    userId,
    expiresAt,
  }: {
    tokenHash: string;
    userId: string;
    expiresAt: Date;
  }): Promise<void> {
    this.recordsByHash.set(tokenHash, { tokenHash, userId, expiresAt, revokedAt: null });
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    const record = this.recordsByHash.get(tokenHash);
    return record ? { ...record } : null;
  }

  async revoke(tokenHash: string): Promise<boolean> {
    const record = this.recordsByHash.get(tokenHash);
    if (!record || record.revokedAt) {
      return false;
    }
    record.revokedAt = new Date();
    return true;
  }

  async deleteAllForUser(userId: string): Promise<void> {
    for (const [hash, record] of this.recordsByHash) {
      if (record.userId === userId) this.recordsByHash.delete(hash);
    }
  }

  async revokeAllForUser(userId: string): Promise<void> {
    const revokedAt = new Date();
    for (const record of this.recordsByHash.values()) {
      if (record.userId === userId && !record.revokedAt) {
        record.revokedAt = revokedAt;
      }
    }
  }
}
