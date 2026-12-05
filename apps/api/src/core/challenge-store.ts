import crypto from 'node:crypto';

const CHALLENGE_BYTES = 16;
const DEFAULT_MAX_SIZE = 10000;

interface ChallengeStoreOptions {
  ttlMs: number;
  maxSize?: number;
  now?: () => number;
}

/**
 * Single-use, short-lived challenges that make encrypted envelopes non-replayable.
 * State lives in process memory: with more than one server instance, replace this
 * with a shared store (e.g. Redis `SET NX EX` on issue, `DEL` on consume)
 * that keeps the same `issue` / `consume` contract.
 */
export class ChallengeStore {
  private readonly ttlMs: number;
  private readonly maxSize: number;
  private readonly now: () => number;
  /** challenge -> expiry timestamp, in insertion order */
  private readonly expiryByChallenge = new Map<string, number>();

  constructor({ ttlMs, maxSize = DEFAULT_MAX_SIZE, now = Date.now }: ChallengeStoreOptions) {
    this.ttlMs = ttlMs;
    this.maxSize = maxSize;
    this.now = now;
  }

  /** @returns a new challenge */
  issue(): string {
    if (this.expiryByChallenge.size >= this.maxSize) {
      this.evictToFit();
    }
    const challenge = crypto.randomBytes(CHALLENGE_BYTES).toString('hex');
    this.expiryByChallenge.set(challenge, this.now() + this.ttlMs);
    return challenge;
  }

  /** @returns true only the first time a live challenge is presented */
  consume(challenge: unknown): boolean {
    if (typeof challenge !== 'string') {
      return false;
    }
    const expiresAt = this.expiryByChallenge.get(challenge);
    if (expiresAt === undefined) {
      return false;
    }
    this.expiryByChallenge.delete(challenge);
    return expiresAt > this.now();
  }

  private evictToFit(): void {
    const currentTime = this.now();
    for (const [challenge, expiresAt] of this.expiryByChallenge) {
      if (expiresAt <= currentTime) {
        this.expiryByChallenge.delete(challenge);
      }
    }
    // Still full of live entries: drop the oldest so memory stays bounded.
    for (const challenge of this.expiryByChallenge.keys()) {
      if (this.expiryByChallenge.size < this.maxSize) {
        break;
      }
      this.expiryByChallenge.delete(challenge);
    }
  }
}
