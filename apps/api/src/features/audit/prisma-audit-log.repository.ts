import type { PrismaClient } from '../../generated/prisma/client.js';
import {
  isAuditEvent,
  type AuditEntry,
  type AuditEvent,
  type AuditLogRecord,
  type AuditLogRepository,
} from './audit.repository.js';

/** PostgreSQL 감사 로그. 탈퇴 시 회원 연결은 외래 키(onDelete: SetNull)로도 끊긴다 */
export class PrismaAuditLogRepository implements AuditLogRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async record(entry: AuditEntry): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        event: entry.event,
        userId: entry.userId,
        emailHash: entry.emailHash ?? null,
        ipPrefix: entry.ipPrefix ?? null,
        targetId: entry.targetId ?? null,
      },
    });
  }

  async listForUser(userId: string): Promise<AuditLogRecord[]> {
    const rows = await this.prisma.auditLog.findMany({ where: { userId }, orderBy: { id: 'asc' } });
    return rows.map((row) => ({
      event: toAuditEvent(row.event),
      userId: row.userId,
      emailHash: row.emailHash,
      ipPrefix: row.ipPrefix,
      targetId: row.targetId,
      createdAt: row.createdAt,
    }));
  }

  async detachUser(userId: string): Promise<void> {
    await this.prisma.auditLog.updateMany({ where: { userId }, data: { userId: null } });
  }
}

function toAuditEvent(value: string): AuditEvent {
  if (!isAuditEvent(value)) throw new Error('알 수 없는 감사 로그 이벤트');
  return value;
}
