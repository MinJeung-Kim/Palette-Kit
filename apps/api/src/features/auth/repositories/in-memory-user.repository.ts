import crypto from 'node:crypto';
import { DuplicateEmailError } from './errors.js';
import type { User, UserRepository } from './index.js';

// Copies keep callers from mutating stored rows, as a real database would.
function copy(user: User | undefined): User | null {
  return user ? { ...user } : null;
}

/** Demo `UserRepository` that keeps users in process memory (lost on restart). */
export class InMemoryUserRepository implements UserRepository {
  private readonly usersById = new Map<string, User>();
  private readonly idsByEmail = new Map<string, string>();

  async findByEmail(email: string): Promise<User | null> {
    const id = this.idsByEmail.get(email);
    return copy(id === undefined ? undefined : this.usersById.get(id));
  }

  async findById(id: string): Promise<User | null> {
    return copy(this.usersById.get(id));
  }

  async create({ email, passwordHash }: { email: string; passwordHash: string }): Promise<User> {
    if (this.idsByEmail.has(email)) {
      throw new DuplicateEmailError();
    }
    const user: User = { id: crypto.randomUUID(), email, passwordHash, createdAt: new Date() };
    this.usersById.set(user.id, user);
    this.idsByEmail.set(email, user.id);
    return { ...user };
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    const user = this.usersById.get(id);
    if (user) {
      user.passwordHash = passwordHash;
    }
  }

  async delete(id: string): Promise<void> {
    const user = this.usersById.get(id);
    if (!user) return;
    this.usersById.delete(id);
    this.idsByEmail.delete(user.email);
  }
}
