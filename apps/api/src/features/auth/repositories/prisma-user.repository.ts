import { Prisma, type PrismaClient } from '../../../generated/prisma/client.js';
import { DuplicateEmailError } from './errors.js';
import type { User, UserRepository } from './index.js';

/** Prisma의 유일 제약 위반 코드 */
const UNIQUE_VIOLATION = 'P2002';

interface UserRow {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
}

function toUser(row: UserRow): User {
  return { id: row.id, email: row.email, passwordHash: row.passwordHash, createdAt: row.createdAt };
}

/** PostgreSQL 회원 저장소 (AuthBase `UserRepository` 계약) */
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByEmail(email: string): Promise<User | null> {
    const row = await this.prisma.user.findUnique({ where: { email } });
    return row ? toUser(row) : null;
  }

  async findById(id: string): Promise<User | null> {
    if (!isUuid(id)) return null;
    const row = await this.prisma.user.findUnique({ where: { id } });
    return row ? toUser(row) : null;
  }

  async create({ email, passwordHash }: { email: string; passwordHash: string }): Promise<User> {
    try {
      return toUser(await this.prisma.user.create({ data: { email, passwordHash } }));
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === UNIQUE_VIOLATION
      ) {
        throw new DuplicateEmailError();
      }
      throw error;
    }
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: { passwordHash, passwordChangedAt: new Date() },
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.user.deleteMany({ where: { id } });
  }
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** uuid 칼럼에 uuid가 아닌 값을 넣으면 DB 오류가 나므로 미리 거른다 */
function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}
