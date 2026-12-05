import type { AuditEntry, AuditLogRecord, AuditLogRepository } from './audit.repository.js';

/** 프로세스 메모리에 두는 감사 로그 (개발·테스트용, 재시작하면 사라진다) */
export class InMemoryAuditLogRepository implements AuditLogRepository {
  private readonly records: AuditLogRecord[] = [];

  async record(entry: AuditEntry): Promise<void> {
    this.records.push({
      event: entry.event,
      userId: entry.userId,
      emailHash: entry.emailHash ?? null,
      ipPrefix: entry.ipPrefix ?? null,
      targetId: entry.targetId ?? null,
      createdAt: new Date(),
    });
  }

  async listForUser(userId: string): Promise<AuditLogRecord[]> {
    return this.records
      .filter((record) => record.userId === userId)
      .map((record) => ({ ...record }));
  }

  async detachUser(userId: string): Promise<void> {
    for (const record of this.records) {
      if (record.userId === userId) record.userId = null;
    }
  }
}
