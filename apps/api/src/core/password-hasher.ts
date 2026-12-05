import crypto from 'node:crypto';
import bcrypt from 'bcrypt';

// bcrypt silently ignores everything after the 72nd byte of its input.
export const MAX_PASSWORD_BYTES = 72;
const DUMMY_PASSWORD_BYTES = 16;

function isWithinBcryptLimit(password: string): boolean {
  return Buffer.byteLength(password, 'utf8') <= MAX_PASSWORD_BYTES;
}

/**
 * Password hashing wrapper. The only module that imports bcrypt.
 * Each hash gets its own random salt, which bcrypt embeds in the output
 * string (`$2b$<cost>$<22-char salt><31-char hash>`), so no salt column is needed.
 */
export class PasswordHasher {
  private readonly rounds: number;
  private dummyHashPromise: Promise<string> | null = null;

  /** @param options.rounds bcrypt cost factor */
  constructor({ rounds }: { rounds: number }) {
    this.rounds = rounds;
  }

  async hash(password: string): Promise<string> {
    if (!isWithinBcryptLimit(password)) {
      throw new Error(`Password exceeds ${MAX_PASSWORD_BYTES} bytes`);
    }
    const salt = await bcrypt.genSalt(this.rounds);
    return bcrypt.hash(password, salt);
  }

  async verify(password: string, passwordHash: string): Promise<boolean> {
    if (!isWithinBcryptLimit(password)) {
      return false;
    }
    return bcrypt.compare(password, passwordHash);
  }

  /**
   * Spends the same time as a real verification. Call it when the account
   * does not exist so response time does not reveal which emails are registered.
   */
  async verifyAgainstDummy(password: string): Promise<void> {
    if (!this.dummyHashPromise) {
      this.dummyHashPromise = this.hash(crypto.randomBytes(DUMMY_PASSWORD_BYTES).toString('hex'));
    }
    await this.verify(password, await this.dummyHashPromise);
  }

  /** True when the hash was created with a lower cost factor than the current one. */
  needsRehash(passwordHash: string): boolean {
    return bcrypt.getRounds(passwordHash) < this.rounds;
  }
}
