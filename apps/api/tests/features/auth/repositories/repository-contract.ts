import { describe, expect, test } from 'vitest';
import { AUDIT_EVENTS } from '../../../../src/features/audit/audit.repository.js';
import { DuplicateEmailError } from '../../../../src/features/auth/repositories/errors.js';
import type { Repositories } from '../../../../src/features/auth/repositories/index.js';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Shared behaviour every repository implementation must satisfy.
 * Run it against a database-backed implementation to check it is a drop-in
 * replacement: `describeRepositoryContract('postgres', () => createPostgresRepositories(testPool))`.
 * The factory must return repositories backed by empty storage on every call.
 */
export function describeRepositoryContract(
  name: string,
  createRepositories: () => Repositories | Promise<Repositories>,
): void {
  describe(`${name} user repository`, () => {
    test('finds a created user by email and by id', async () => {
      const { userRepository } = await createRepositories();

      const created = await userRepository.create({
        email: 'a@example.com',
        passwordHash: 'hash-1',
      });

      expect(created).toEqual({
        id: expect.any(String),
        email: 'a@example.com',
        passwordHash: 'hash-1',
        createdAt: expect.any(Date),
      });
      expect(await userRepository.findByEmail('a@example.com')).toEqual(created);
      expect(await userRepository.findById(created.id)).toEqual(created);
    });

    test('returns null for an unknown email or id', async () => {
      const { userRepository } = await createRepositories();

      expect(await userRepository.findByEmail('missing@example.com')).toBeNull();
      expect(await userRepository.findById('00000000-0000-4000-8000-000000000000')).toBeNull();
    });

    test('throws DuplicateEmailError when the email is taken', async () => {
      const { userRepository } = await createRepositories();
      await userRepository.create({ email: 'a@example.com', passwordHash: 'hash-1' });

      await expect(
        userRepository.create({ email: 'a@example.com', passwordHash: 'hash-2' }),
      ).rejects.toBeInstanceOf(DuplicateEmailError);
    });

    test('replaces the password hash', async () => {
      const { userRepository } = await createRepositories();
      const user = await userRepository.create({ email: 'a@example.com', passwordHash: 'hash-1' });

      await userRepository.updatePasswordHash(user.id, 'hash-2');

      expect((await userRepository.findById(user.id))?.passwordHash).toBe('hash-2');
    });
  });

  describe(`${name} refresh token repository`, () => {
    async function setup() {
      const { userRepository, refreshTokenRepository } = await createRepositories();
      const user = await userRepository.create({ email: 'a@example.com', passwordHash: 'hash-1' });
      const expiresAt = new Date(Date.now() + HOUR_MS);
      return { refreshTokenRepository, user, expiresAt };
    }

    test('finds a created token by its hash', async () => {
      const { refreshTokenRepository, user, expiresAt } = await setup();

      await refreshTokenRepository.create({ tokenHash: 'hash-a', userId: user.id, expiresAt });

      expect(await refreshTokenRepository.findByTokenHash('hash-a')).toEqual({
        tokenHash: 'hash-a',
        userId: user.id,
        expiresAt,
        revokedAt: null,
      });
      expect(await refreshTokenRepository.findByTokenHash('missing')).toBeNull();
    });

    test('revokes a token exactly once', async () => {
      const { refreshTokenRepository, user, expiresAt } = await setup();
      await refreshTokenRepository.create({ tokenHash: 'hash-a', userId: user.id, expiresAt });

      const results = await Promise.all([
        refreshTokenRepository.revoke('hash-a'),
        refreshTokenRepository.revoke('hash-a'),
      ]);

      expect(results.filter(Boolean)).toHaveLength(1);
      expect(await refreshTokenRepository.revoke('missing')).toBe(false);
      expect((await refreshTokenRepository.findByTokenHash('hash-a'))?.revokedAt).toEqual(
        expect.any(Date),
      );
    });

    test('revokes every token of one user and leaves other users alone', async () => {
      const { userRepository, refreshTokenRepository } = await createRepositories();
      const alice = await userRepository.create({
        email: 'alice@example.com',
        passwordHash: 'hash-1',
      });
      const bob = await userRepository.create({ email: 'bob@example.com', passwordHash: 'hash-2' });
      const expiresAt = new Date(Date.now() + HOUR_MS);
      await refreshTokenRepository.create({ tokenHash: 'alice-1', userId: alice.id, expiresAt });
      await refreshTokenRepository.create({ tokenHash: 'alice-2', userId: alice.id, expiresAt });
      await refreshTokenRepository.create({ tokenHash: 'bob-1', userId: bob.id, expiresAt });

      await refreshTokenRepository.revokeAllForUser(alice.id);

      expect((await refreshTokenRepository.findByTokenHash('alice-1'))?.revokedAt).toEqual(
        expect.any(Date),
      );
      expect((await refreshTokenRepository.findByTokenHash('alice-2'))?.revokedAt).toEqual(
        expect.any(Date),
      );
      expect((await refreshTokenRepository.findByTokenHash('bob-1'))?.revokedAt).toBeNull();
    });

    test('deletes every token of one user and leaves other users alone', async () => {
      const { userRepository, refreshTokenRepository } = await createRepositories();
      const alice = await userRepository.create({ email: 'alice@example.com', passwordHash: 'h' });
      const bob = await userRepository.create({ email: 'bob@example.com', passwordHash: 'h' });
      const expiresAt = new Date(Date.now() + HOUR_MS);
      await refreshTokenRepository.create({ tokenHash: 'alice-1', userId: alice.id, expiresAt });
      await refreshTokenRepository.create({ tokenHash: 'bob-1', userId: bob.id, expiresAt });

      await refreshTokenRepository.deleteAllForUser(alice.id);

      expect(await refreshTokenRepository.findByTokenHash('alice-1')).toBeNull();
      expect(await refreshTokenRepository.findByTokenHash('bob-1')).not.toBeNull();
    });
  });

  describe(`${name} user deletion`, () => {
    test('deletes a user so neither email nor id finds it, and the email can register again', async () => {
      const { userRepository } = await createRepositories();
      const user = await userRepository.create({ email: 'a@example.com', passwordHash: 'h' });

      await userRepository.delete(user.id);

      expect(await userRepository.findById(user.id)).toBeNull();
      expect(await userRepository.findByEmail('a@example.com')).toBeNull();
      await expect(
        userRepository.create({ email: 'a@example.com', passwordHash: 'h2' }),
      ).resolves.toMatchObject({ email: 'a@example.com' });
    });
  });

  describe(`${name} audit log repository`, () => {
    test('records entries per user in order and detaches them on account deletion', async () => {
      const { userRepository, auditLogRepository } = await createRepositories();
      const user = await userRepository.create({ email: 'a@example.com', passwordHash: 'h' });

      await auditLogRepository.record({
        event: AUDIT_EVENTS.signup,
        userId: user.id,
        ipPrefix: '203.0.113.0/24',
      });
      await auditLogRepository.record({ event: AUDIT_EVENTS.loginSuccess, userId: user.id });
      await auditLogRepository.record({
        event: AUDIT_EVENTS.loginFailure,
        userId: null,
        emailHash: 'e'.repeat(64),
      });

      const records = await auditLogRepository.listForUser(user.id);
      expect(records.map((record) => record.event)).toEqual(['signup', 'login.success']);
      expect(records[0]).toMatchObject({
        ipPrefix: '203.0.113.0/24',
        emailHash: null,
        targetId: null,
      });

      await auditLogRepository.detachUser(user.id);
      expect(await auditLogRepository.listForUser(user.id)).toEqual([]);
    });
  });
}
