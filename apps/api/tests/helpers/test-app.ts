import crypto from 'node:crypto';
import type { Server } from 'node:http';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { loadConfig, type Env } from '../../src/core/config.js';
import { createLogger } from '../../src/core/logger.js';
import type { Envelope } from '../../src/core/transport-crypto.js';
import {
  createInMemoryRepositories,
  type Repositories,
} from '../../src/features/auth/repositories/index.js';

export const AUTH = '/api/auth';
export const ACCOUNT = '/api/account';
const TEST_ENV: Env = Object.freeze({
  NODE_ENV: 'test',
  JWT_ACCESS_SECRET: 'test-secret-test-secret-test-secret-0123',
  // Lowest cost bcrypt accepts, so the suite stays fast.
  BCRYPT_ROUNDS: '4',
});

export type Agent = ReturnType<typeof request.agent>;

export interface TransportKey {
  keyId: string;
  publicKey: string;
  challenge: string;
}

/** Builds an isolated app (own repositories, keys and rate-limit counters) per test. */
export async function createTestApp(
  envOverrides?: Env,
  repositories: Repositories = createInMemoryRepositories(),
): Promise<{ app: Server; repositories: Repositories }> {
  const nestApp = await createApp({
    config: loadConfig({ ...TEST_ENV, ...envOverrides }),
    repositories,
    logger: createLogger({ silent: true }),
  });
  await nestApp.init();
  return { app: nestApp.getHttpServer(), repositories };
}

/** Mirrors what the browser client does with WebCrypto, using Node's crypto. */
export function sealEnvelope(
  transportKey: TransportKey,
  purpose: string,
  data: unknown,
  overrides?: Partial<Envelope>,
): Envelope {
  const aesKey = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
  cipher.setAAD(Buffer.from(purpose, 'utf8'));
  const plaintext = JSON.stringify({ challenge: transportKey.challenge, data });
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  const publicKey = crypto.createPublicKey({
    key: Buffer.from(transportKey.publicKey, 'base64'),
    format: 'der',
    type: 'spki',
  });
  const encryptedKey = crypto.publicEncrypt(
    { key: publicKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
    aesKey,
  );
  return {
    keyId: transportKey.keyId,
    encryptedKey: encryptedKey.toString('base64'),
    iv: iv.toString('base64'),
    ciphertext: ciphertext.toString('base64'),
    ...overrides,
  };
}

export async function fetchTransportKey(agent: Agent): Promise<TransportKey> {
  const response = await agent.get(`${AUTH}/transport-key`).expect(200);
  return response.body;
}

/** Fetches a fresh transport key and returns an envelope for `data`. */
export async function seal(agent: Agent, purpose: string, data: unknown): Promise<Envelope> {
  return sealEnvelope(await fetchTransportKey(agent), purpose, data);
}

export async function register(agent: Agent, credentials: unknown): Promise<request.Response> {
  return agent.post(`${AUTH}/register`).send(await seal(agent, 'auth.register', credentials));
}

export async function login(agent: Agent, credentials: unknown): Promise<request.Response> {
  return agent.post(`${AUTH}/login`).send(await seal(agent, 'auth.login', credentials));
}

export function createAgent(app: Server): Agent {
  return request.agent(app);
}
