import type { Response } from 'supertest';
import { describe, expect, test } from 'vitest';

import { AUDIT_EVENTS } from '../../../src/features/audit/audit.repository.js';
import {
  ACCOUNT,
  AUTH,
  createAgent,
  createTestApp,
  login,
  register,
  seal,
  type Agent,
} from '../../helpers/test-app.js';

// 테스트 전용 가짜 계정 (.claude/rules/privacy.md)
const CREDENTIALS = Object.freeze({ email: 'user@example.com', password: 'correct horse battery' });
const NEW_PASSWORD = 'violet harbor lantern 7';

function bearer(response: Response): string {
  const token: unknown = response.body.accessToken;
  if (typeof token !== 'string') throw new Error('로그인 응답에 액세스 토큰이 없음');
  return `Bearer ${token}`;
}

async function signedIn(): Promise<{
  agent: Agent;
  auth: string;
  repositories: Awaited<ReturnType<typeof createTestApp>>['repositories'];
}> {
  const { app, repositories } = await createTestApp();
  const agent = createAgent(app);
  await register(agent, CREDENTIALS);
  const response = await login(agent, CREDENTIALS);
  return { agent, auth: bearer(response), repositories };
}

async function changePassword(agent: Agent, auth: string, data: unknown): Promise<Response> {
  return agent
    .post(`${ACCOUNT}/password`)
    .set('Authorization', auth)
    .send(await seal(agent, 'account.password', data));
}

async function deleteAccount(agent: Agent, auth: string, data: unknown): Promise<Response> {
  return agent
    .delete(ACCOUNT)
    .set('Authorization', auth)
    .send(await seal(agent, 'account.delete', data));
}

describe('비밀번호 변경', () => {
  test('지금 비밀번호가 맞으면 바꾸고 새 세션을 주며, 새 비밀번호로만 로그인된다', async () => {
    const { agent, auth } = await signedIn();

    const response = await changePassword(agent, auth, {
      currentPassword: CREDENTIALS.password,
      newPassword: NEW_PASSWORD,
    });

    expect(response.status).toBe(200);
    expect(response.body.accessToken).toEqual(expect.any(String));
    expect(response.headers['set-cookie']?.[0]).toMatch(/refresh_token=.*HttpOnly/);
    expect((await login(agent, CREDENTIALS)).status).toBe(401);
    expect((await login(agent, { ...CREDENTIALS, password: NEW_PASSWORD })).status).toBe(200);
  });

  test('바꾸기 전에 받은 리프레시 토큰은 모두 쓸 수 없다', async () => {
    const { app } = await createTestApp();
    const other = createAgent(app);
    const agent = createAgent(app);
    await register(agent, CREDENTIALS);
    await login(other, CREDENTIALS);
    const auth = bearer(await login(agent, CREDENTIALS));

    const changed = await changePassword(agent, auth, {
      currentPassword: CREDENTIALS.password,
      newPassword: NEW_PASSWORD,
    });
    // 새 쿠키는 Path=/api/auth로 설정된다. supertest 쿠키 저장소는 다른 경로 응답의 쿠키를 받지 않아 직접 보낸다
    const fresh = changed.headers['set-cookie']?.[0]?.split(';')[0] ?? '';

    expect((await other.post(`${AUTH}/refresh`)).status).toBe(401);
    expect((await createAgent(app).post(`${AUTH}/refresh`).set('Cookie', fresh)).status).toBe(200);
  });

  test.each([
    [
      '지금 비밀번호가 틀리면 401',
      { currentPassword: 'wrong password!', newPassword: NEW_PASSWORD },
      401,
    ],
    [
      '새 비밀번호가 정책에 맞지 않으면 400',
      { currentPassword: CREDENTIALS.password, newPassword: 'short' },
      400,
    ],
  ])('%s', async (_label, data, status) => {
    const { agent, auth } = await signedIn();
    expect((await changePassword(agent, auth, data)).status).toBe(status);
  });

  test('로그인하지 않았거나 평문 본문이면 거부한다', async () => {
    const { agent, auth } = await signedIn();
    const body = { currentPassword: CREDENTIALS.password, newPassword: NEW_PASSWORD };

    expect(
      (await agent.post(`${ACCOUNT}/password`).send(await seal(agent, 'account.password', body)))
        .status,
    ).toBe(401);
    const plain = await agent.post(`${ACCOUNT}/password`).set('Authorization', auth).send(body);
    expect(plain.status).toBe(400);
    expect(plain.body.error.code).toBe('INVALID_ENCRYPTED_PAYLOAD');
  });

  test('다른 용도로 만든 봉투는 쓸 수 없다', async () => {
    const { agent, auth } = await signedIn();
    const envelope = await seal(agent, 'auth.login', {
      currentPassword: CREDENTIALS.password,
      newPassword: NEW_PASSWORD,
    });
    const response = await agent
      .post(`${ACCOUNT}/password`)
      .set('Authorization', auth)
      .send(envelope);
    expect(response.status).toBe(400);
  });
});

describe('회원 탈퇴', () => {
  test('비밀번호를 확인하면 계정을 지우고 쿠키를 만료시키며, 다시 로그인할 수 없다', async () => {
    const { agent, auth, repositories } = await signedIn();
    const user = await repositories.userRepository.findByEmail(CREDENTIALS.email);

    const response = await deleteAccount(agent, auth, { password: CREDENTIALS.password });

    expect(response.status).toBe(204);
    expect(response.headers['set-cookie']?.[0]).toMatch(/refresh_token=;/);
    expect(await repositories.userRepository.findByEmail(CREDENTIALS.email)).toBeNull();
    expect((await login(agent, CREDENTIALS)).status).toBe(401);
    expect((await agent.post(`${AUTH}/refresh`)).status).toBe(401);
    // 감사 로그는 회원 연결만 끊고 남긴다
    expect(await repositories.auditLogRepository.listForUser(user?.id ?? '')).toEqual([]);
  });

  test('비밀번호가 틀리면 지우지 않는다', async () => {
    const { agent, auth, repositories } = await signedIn();

    expect((await deleteAccount(agent, auth, { password: 'wrong password!' })).status).toBe(401);
    expect(await repositories.userRepository.findByEmail(CREDENTIALS.email)).not.toBeNull();
  });
});

describe('감사 로그', () => {
  test('가입·로그인·비밀번호 변경·로그아웃을 남기고, 비밀번호·토큰은 넣지 않는다', async () => {
    const { agent, auth, repositories } = await signedIn();
    await changePassword(agent, auth, {
      currentPassword: CREDENTIALS.password,
      newPassword: NEW_PASSWORD,
    });
    await agent.post(`${AUTH}/logout`);
    const user = await repositories.userRepository.findByEmail(CREDENTIALS.email);

    const records = await repositories.auditLogRepository.listForUser(user?.id ?? '');

    expect(records.map((record) => record.event)).toEqual([
      AUDIT_EVENTS.signup,
      AUDIT_EVENTS.loginSuccess,
      AUDIT_EVENTS.passwordChange,
      AUDIT_EVENTS.logout,
    ]);
    const serialized = JSON.stringify(records);
    expect(serialized).not.toContain(CREDENTIALS.password);
    expect(serialized).not.toContain(NEW_PASSWORD);
    expect(
      records.every(
        (record) =>
          record.ipPrefix === null ||
          record.ipPrefix.endsWith('/24') ||
          record.ipPrefix.endsWith('/48'),
      ),
    ).toBe(true);
  });

  test('리프레시 토큰 재사용을 남긴다', async () => {
    const { app, repositories } = await createTestApp();
    const agent = createAgent(app);
    await register(agent, CREDENTIALS);
    const first = await login(agent, CREDENTIALS);
    const stolen = first.headers['set-cookie']?.[0]?.split(';')[0] ?? '';
    await agent.post(`${AUTH}/refresh`);

    await createAgent(app).post(`${AUTH}/refresh`).set('Cookie', stolen);

    const user = await repositories.userRepository.findByEmail(CREDENTIALS.email);
    const events = (await repositories.auditLogRepository.listForUser(user?.id ?? '')).map(
      (r) => r.event,
    );
    expect(events).toContain(AUDIT_EVENTS.tokenReuse);
  });
});
