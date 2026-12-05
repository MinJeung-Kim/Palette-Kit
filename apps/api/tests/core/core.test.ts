import { describe, expect, test } from 'vitest';
import { ChallengeStore } from '../../src/core/challenge-store.js';
import { loadConfig, type Env } from '../../src/core/config.js';
import { PasswordHasher } from '../../src/core/password-hasher.js';

describe('config', () => {
  test('runs with no environment variables outside production', () => {
    const config = loadConfig({});

    expect(config.isProduction).toBe(false);
    expect(config.bcryptRounds).toBe(12);
    expect(config.jwt.isEphemeralSecret).toBe(true);
    expect(config.requireHttps).toBe(false);
  });

  test('requires HTTPS and secure cookies by default in production', () => {
    const config = loadConfig({
      NODE_ENV: 'production',
      JWT_ACCESS_SECRET: 's'.repeat(32),
      DATABASE_URL: 'postgresql://user@localhost:5432/db',
    });

    expect(config.requireHttps).toBe(true);
    expect(config.cookieSecure).toBe(true);
    expect(config.apiDocsEnabled).toBe(false);
  });

  test.each<[string, Env]>([
    ['a missing JWT secret in production', { NODE_ENV: 'production' }],
    ['a short JWT secret', { JWT_ACCESS_SECRET: 'short' }],
    [
      'a weak bcrypt cost in production',
      { NODE_ENV: 'production', JWT_ACCESS_SECRET: 's'.repeat(32), BCRYPT_ROUNDS: '8' },
    ],
    ['a TLS key without a certificate', { HTTPS_KEY_PATH: 'key.pem' }],
    ['a non-numeric port', { PORT: 'abc' }],
    [
      'a missing DATABASE_URL in production',
      { NODE_ENV: 'production', JWT_ACCESS_SECRET: 's'.repeat(32) },
    ],
  ])('refuses to start with %s', (_label, env) => {
    expect(() => loadConfig(env)).toThrow();
  });
});

describe('challenge store', () => {
  test('accepts a challenge once and only before it expires', () => {
    let currentTime = 0;
    const store = new ChallengeStore({ ttlMs: 1000, now: () => currentTime });
    const used = store.issue();
    const expired = store.issue();

    expect(store.consume(used)).toBe(true);
    expect(store.consume(used)).toBe(false);
    currentTime = 1000;
    expect(store.consume(expired)).toBe(false);
    expect(store.consume('never-issued')).toBe(false);
    expect(store.consume(undefined)).toBe(false);
  });

  test('stays within its size limit by dropping the oldest challenge', () => {
    const store = new ChallengeStore({ ttlMs: 1000, maxSize: 2 });
    const oldest = store.issue();
    const middle = store.issue();
    const newest = store.issue();

    expect(store.consume(oldest)).toBe(false);
    expect(store.consume(middle)).toBe(true);
    expect(store.consume(newest)).toBe(true);
  });
});

describe('password hasher', () => {
  const hasher = new PasswordHasher({ rounds: 4 });

  test('verifies only the original password', async () => {
    const passwordHash = await hasher.hash('correct horse battery');

    expect(await hasher.verify('correct horse battery', passwordHash)).toBe(true);
    expect(await hasher.verify('correct horse batterx', passwordHash)).toBe(false);
  });

  test('refuses to hash a password bcrypt would truncate', async () => {
    await expect(hasher.hash('가'.repeat(25))).rejects.toThrow('72 bytes');
  });

  test('reports hashes made with a lower cost factor as needing a rehash', async () => {
    const passwordHash = await hasher.hash('correct horse battery');

    expect(hasher.needsRehash(passwordHash)).toBe(false);
    expect(new PasswordHasher({ rounds: 5 }).needsRehash(passwordHash)).toBe(true);
  });
});
