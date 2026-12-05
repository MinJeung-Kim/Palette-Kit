import { describe, expect, test } from 'vitest';
import type { Server } from 'node:http';
import type { Response } from 'supertest';
import {
  AUTH,
  createTestApp,
  createAgent,
  sealEnvelope,
  fetchTransportKey,
  seal,
  register,
  login,
} from '../../helpers/test-app.js';

const CREDENTIALS = Object.freeze({ email: 'user@example.com', password: 'correct horse battery' });

function refreshCookieOf(response: Response): string | undefined {
  const cookies = response.headers['set-cookie'] as unknown as string[] | undefined;
  return (cookies || []).find((cookie) => cookie.startsWith('refresh_token='));
}

/** The `refresh_token=<value>` pair of the cookie the response sets; fails the test when there is none. */
function refreshCookiePairOf(response: Response): string {
  const cookie = refreshCookieOf(response);
  if (cookie === undefined) {
    throw new Error('Response did not set a refresh cookie');
  }
  return cookie.split(';')[0] ?? '';
}

describe('register', () => {
  test('creates the account and returns it without any password field', async () => {
    const { app } = await createTestApp();

    const response = await register(createAgent(app), CREDENTIALS);

    expect(response.status).toBe(201);
    expect(response.body.user).toEqual({
      id: expect.any(String),
      email: CREDENTIALS.email,
      createdAt: expect.any(String),
    });
  });

  test('stores a salted bcrypt hash instead of the password', async () => {
    const { app, repositories } = await createTestApp();
    const agent = createAgent(app);

    await register(agent, CREDENTIALS);
    await register(agent, { email: 'other@example.com', password: CREDENTIALS.password });

    const first = await repositories.userRepository.findByEmail(CREDENTIALS.email);
    const second = await repositories.userRepository.findByEmail('other@example.com');
    expect(first?.passwordHash).toMatch(/^\$2[aby]\$04\$.{53}$/);
    expect(first?.passwordHash).not.toContain(CREDENTIALS.password);
    // Same password, different salt, different hash.
    expect(second?.passwordHash).toEqual(expect.any(String));
    expect(second?.passwordHash).not.toBe(first?.passwordHash);
  });

  test('normalizes the email so a differently-cased duplicate is rejected with 409', async () => {
    const { app } = await createTestApp();
    const agent = createAgent(app);
    await register(agent, CREDENTIALS);

    const response = await register(agent, { ...CREDENTIALS, email: '  USER@Example.com ' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  test.each([
    ['an invalid email', { email: 'not-an-email', password: 'long enough password' }, 'email'],
    [
      'a password shorter than 12 characters',
      { email: 'a@example.com', password: 'short-pass1' },
      'password',
    ],
    ['a common password', { email: 'a@example.com', password: 'Password1234' }, 'password'],
    [
      'a password longer than 72 bytes',
      { email: 'a@example.com', password: 'xy'.repeat(37) },
      'password',
    ],
  ])('rejects %s with 400', async (_label, credentials, field) => {
    const { app } = await createTestApp();

    const response = await register(createAgent(app), credentials);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.map((detail: { field: string }) => detail.field)).toEqual([
      field,
    ]);
  });
});

describe('transport encryption', () => {
  test('rejects a plaintext credentials body', async () => {
    const { app } = await createTestApp();

    const response = await createAgent(app).post(`${AUTH}/login`).send(CREDENTIALS);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_ENCRYPTED_PAYLOAD');
  });

  test('rejects a replayed envelope because the challenge is single-use', async () => {
    const { app } = await createTestApp();
    const agent = createAgent(app);
    await register(agent, CREDENTIALS);
    const envelope = await seal(agent, 'auth.login', CREDENTIALS);

    const first = await agent.post(`${AUTH}/login`).send(envelope);
    const replay = await agent.post(`${AUTH}/login`).send(envelope);

    expect(first.status).toBe(200);
    expect(replay.status).toBe(400);
    expect(replay.body.error.code).toBe('TRANSPORT_CHALLENGE_INVALID');
  });

  test('rejects an envelope whose challenge has expired', async () => {
    const { app } = await createTestApp({ TRANSPORT_CHALLENGE_TTL_SECONDS: '0' });
    const agent = createAgent(app);

    const response = await login(agent, CREDENTIALS);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('TRANSPORT_CHALLENGE_INVALID');
  });

  test('rejects an envelope sealed for a different endpoint', async () => {
    const { app } = await createTestApp();
    const agent = createAgent(app);
    const envelope = await seal(agent, 'auth.register', CREDENTIALS);

    const response = await agent.post(`${AUTH}/login`).send(envelope);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_ENCRYPTED_PAYLOAD');
  });

  test('rejects a tampered ciphertext', async () => {
    const { app } = await createTestApp();
    const agent = createAgent(app);
    const envelope = await seal(agent, 'auth.login', CREDENTIALS);
    const bytes = Buffer.from(envelope.ciphertext, 'base64');
    bytes[0] = (bytes[0] ?? 0) ^ 1;

    const response = await agent
      .post(`${AUTH}/login`)
      .send({ ...envelope, ciphertext: bytes.toString('base64') });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_ENCRYPTED_PAYLOAD');
  });

  test('tells the client to refetch when the envelope names another key', async () => {
    const { app } = await createTestApp();
    const agent = createAgent(app);
    const envelope = sealEnvelope(await fetchTransportKey(agent), 'auth.login', CREDENTIALS, {
      keyId: 'stale',
    });

    const response = await agent.post(`${AUTH}/login`).send(envelope);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('TRANSPORT_KEY_MISMATCH');
  });
});

describe('login', () => {
  test('returns an access token and sets the refresh token as an httpOnly cookie', async () => {
    const { app } = await createTestApp();
    const agent = createAgent(app);
    await register(agent, CREDENTIALS);

    const response = await login(agent, CREDENTIALS);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      accessToken: expect.any(String),
      tokenType: 'Bearer',
      expiresIn: 900,
      user: expect.objectContaining({ email: CREDENTIALS.email }),
    });
    const cookie = refreshCookieOf(response);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\/api\/auth/);
    expect(JSON.stringify(response.body)).not.toContain(
      refreshCookiePairOf(response).split('=')[1],
    );
  });

  test('marks the refresh cookie Secure when secure cookies are enabled', async () => {
    const { app } = await createTestApp({ COOKIE_SECURE: 'true' });
    const agent = createAgent(app);
    await register(agent, CREDENTIALS);

    const response = await login(agent, CREDENTIALS);

    expect(refreshCookieOf(response)).toMatch(/Secure/);
  });

  test.each([
    ['a wrong password', { email: CREDENTIALS.email, password: 'wrong password' }],
    ['an unknown email', { email: 'nobody@example.com', password: CREDENTIALS.password }],
    [
      'a password that only matches in its first 72 bytes',
      { email: 'long@example.com', password: 'yz'.repeat(40) },
    ],
  ])('answers %s with the same 401', async (_label, credentials) => {
    const { app } = await createTestApp();
    const agent = createAgent(app);
    await register(agent, CREDENTIALS);
    await register(agent, { email: 'long@example.com', password: 'yz'.repeat(36) });

    const response = await login(agent, credentials);

    expect(response.status).toBe(401);
    expect(response.body.error).toEqual({
      code: 'INVALID_CREDENTIALS',
      message: 'Email or password is incorrect',
    });
    expect(refreshCookieOf(response)).toBeUndefined();
  });

  test('upgrades the stored hash when the configured cost factor has been raised', async () => {
    // Register with cost 4, then log in through an app that shares the data but uses cost 5.
    const { app: oldApp, repositories } = await createTestApp();
    const { app: newApp } = await createTestApp({ BCRYPT_ROUNDS: '5' }, repositories);
    await register(createAgent(oldApp), CREDENTIALS);

    const response = await login(createAgent(newApp), CREDENTIALS);

    expect(response.status).toBe(200);
    const user = await repositories.userRepository.findByEmail(CREDENTIALS.email);
    expect(user?.passwordHash).toMatch(/^\$2[aby]\$05\$/);
  });

  test('is rate limited per client', async () => {
    const { app } = await createTestApp({ RATE_LIMIT_CREDENTIAL_MAX: '2' });
    const agent = createAgent(app);

    await login(agent, CREDENTIALS);
    await login(agent, CREDENTIALS);
    const response = await login(agent, CREDENTIALS);

    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe('TOO_MANY_REQUESTS');
  });
});

describe('me', () => {
  test('returns the current user for a valid access token', async () => {
    const { app } = await createTestApp();
    const agent = createAgent(app);
    await register(agent, CREDENTIALS);
    const { body } = await login(agent, CREDENTIALS);

    const response = await agent
      .get(`${AUTH}/me`)
      .set('Authorization', `Bearer ${body.accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe(CREDENTIALS.email);
  });

  test.each([
    ['no token', undefined],
    ['a malformed token', 'Bearer not-a-jwt'],
    [
      'an unsigned "alg: none" token',
      `Bearer ${Buffer.from('{"alg":"none"}').toString('base64')}.e30.`,
    ],
  ])('answers %s with 401', async (_label, header) => {
    const { app } = await createTestApp();
    const pending = createAgent(app).get(`${AUTH}/me`);

    const response = await (header ? pending.set('Authorization', header) : pending);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  test('answers a token signed with another secret with 401', async () => {
    const issuer = await createTestApp({
      JWT_ACCESS_SECRET: 'another-secret-another-secret-012345',
    });
    const issuerAgent = createAgent(issuer.app);
    await register(issuerAgent, CREDENTIALS);
    const { body } = await login(issuerAgent, CREDENTIALS);
    const { app } = await createTestApp();

    const response = await createAgent(app)
      .get(`${AUTH}/me`)
      .set('Authorization', `Bearer ${body.accessToken}`);

    expect(response.status).toBe(401);
  });
});

describe('refresh', () => {
  async function loggedInAgent(app: Server) {
    const agent = createAgent(app);
    await register(agent, CREDENTIALS);
    const response = await login(agent, CREDENTIALS);
    return { agent, cookie: refreshCookiePairOf(response) };
  }

  test('issues a new access token and rotates the refresh cookie', async () => {
    const { app } = await createTestApp();
    const { agent, cookie } = await loggedInAgent(app);

    const response = await agent.post(`${AUTH}/refresh`);

    expect(response.status).toBe(200);
    expect(response.body.accessToken).toEqual(expect.any(String));
    expect(refreshCookiePairOf(response)).not.toBe(cookie);
  });

  test('answers 401 when there is no refresh cookie', async () => {
    const { app } = await createTestApp();

    const response = await createAgent(app).post(`${AUTH}/refresh`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });

  test('ends every session of the user when an already-rotated token is reused', async () => {
    const { app } = await createTestApp();
    const { agent, cookie: stolenCookie } = await loggedInAgent(app);
    await agent.post(`${AUTH}/refresh`).expect(200);

    const reuse = await createAgent(app).post(`${AUTH}/refresh`).set('Cookie', stolenCookie);
    const legitimate = await agent.post(`${AUTH}/refresh`);

    expect(reuse.status).toBe(401);
    expect(legitimate.status).toBe(401);
  });

  test('answers 401 once the refresh token has expired', async () => {
    const { app } = await createTestApp({ REFRESH_TTL_SECONDS: '0' });
    const agent = createAgent(app);
    await register(agent, CREDENTIALS);
    const cookie = refreshCookiePairOf(await login(agent, CREDENTIALS));

    const response = await createAgent(app).post(`${AUTH}/refresh`).set('Cookie', cookie);

    expect(response.status).toBe(401);
  });
});

describe('logout', () => {
  test('revokes the refresh token and clears the cookie', async () => {
    const { app } = await createTestApp();
    const agent = createAgent(app);
    await register(agent, CREDENTIALS);
    const cookie = refreshCookiePairOf(await login(agent, CREDENTIALS));

    const response = await agent.post(`${AUTH}/logout`);
    const afterLogout = await createAgent(app).post(`${AUTH}/refresh`).set('Cookie', cookie);

    expect(response.status).toBe(204);
    expect(refreshCookieOf(response)).toMatch(/refresh_token=;/);
    expect(afterLogout.status).toBe(401);
  });

  test('succeeds even without a session', async () => {
    const { app } = await createTestApp();

    const response = await createAgent(app).post(`${AUTH}/logout`);

    expect(response.status).toBe(204);
  });
});

describe('app', () => {
  test('rejects plain HTTP when HTTPS is required but still answers health checks', async () => {
    const { app } = await createTestApp({ REQUIRE_HTTPS: 'true' });
    const agent = createAgent(app);

    const api = await agent.get(`${AUTH}/transport-key`);
    const health = await agent.get('/api/health');

    expect(api.status).toBe(403);
    expect(api.body.error.code).toBe('HTTPS_REQUIRED');
    expect(health.status).toBe(200);
  });

  test('accepts requests forwarded as HTTPS by a trusted proxy', async () => {
    const { app } = await createTestApp({ REQUIRE_HTTPS: 'true', TRUST_PROXY: '1' });

    const response = await createAgent(app)
      .get(`${AUTH}/transport-key`)
      .set('X-Forwarded-Proto', 'https');

    expect(response.status).toBe(200);
  });

  test('serves the API docs outside production with inline styles allowed only on the docs pages', async () => {
    const { app } = await createTestApp();
    const agent = createAgent(app);

    const page = await agent.get('/api/docs').redirects(1);
    const document = await agent.get('/api/docs-json');
    const api = await agent.get(`${AUTH}/transport-key`);

    expect(page.status).toBe(200);
    expect(page.headers['content-type']).toMatch(/text\/html/);
    expect(page.headers['content-security-policy']).toMatch(/style-src 'self' 'unsafe-inline'/);
    expect(page.headers['content-security-policy']).toMatch(/script-src 'self'(;|$)/);
    expect(Object.keys(document.body.paths)).toEqual(
      expect.arrayContaining([
        `${AUTH}/register`,
        `${AUTH}/login`,
        `${AUTH}/refresh`,
        `${AUTH}/logout`,
        `${AUTH}/me`,
      ]),
    );
    expect(api.headers['content-security-policy']).not.toMatch(/unsafe-inline/);
  });

  test('does not serve the API docs in production', async () => {
    // 10 is the lowest bcrypt cost the production config accepts.
    const { app } = await createTestApp({
      NODE_ENV: 'production',
      REQUIRE_HTTPS: 'false',
      BCRYPT_ROUNDS: '10',
      // 운영은 DB가 필수다. 테스트는 저장소를 주입하므로 실제로 연결하지 않는다
      DATABASE_URL: 'postgresql://user@localhost:5432/unused',
    });
    const agent = createAgent(app);

    const page = await agent.get('/api/docs');
    const document = await agent.get('/api/docs-json');

    expect(page.status).toBe(404);
    expect(page.headers['content-security-policy']).not.toMatch(/unsafe-inline/);
    expect(document.status).toBe(404);
    expect(document.body.error.code).toBe('NOT_FOUND');
  });

  test('answers unknown routes and malformed JSON in the common error format', async () => {
    const { app } = await createTestApp();
    const agent = createAgent(app);

    const missing = await agent.get('/api/nope');
    const malformed = await agent
      .post(`${AUTH}/login`)
      .set('Content-Type', 'application/json')
      .send('{oops');

    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('INVALID_JSON');
  });
});
