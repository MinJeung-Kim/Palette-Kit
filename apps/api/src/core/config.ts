import crypto from 'node:crypto';

const DEFAULT_PORT = 3000;
const DEFAULT_ACCESS_TTL_SECONDS = 15 * 60;
const DEFAULT_REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;
const DEFAULT_BCRYPT_ROUNDS = 12;
const MIN_BCRYPT_ROUNDS_PRODUCTION = 10;
const MIN_BCRYPT_ROUNDS = 4;
const MAX_BCRYPT_ROUNDS = 15;
const MIN_JWT_SECRET_LENGTH = 32;
const DEFAULT_CHALLENGE_TTL_SECONDS = 120;
const DEFAULT_RATE_LIMIT_WINDOW_SECONDS = 15 * 60;
const DEFAULT_CREDENTIAL_RATE_LIMIT_MAX = 20;
const DEFAULT_GENERAL_RATE_LIMIT_MAX = 200;

export type Env = Record<string, string | undefined>;

function readInt(env: Env, key: string, fallback: number): number {
  const raw = env[key];
  if (raw === undefined || raw === '') {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${key} must be a non-negative integer`);
  }
  return value;
}

function readBool(env: Env, key: string, fallback: boolean): boolean {
  const raw = env[key];
  if (raw === undefined || raw === '') {
    return fallback;
  }
  if (raw === 'true') {
    return true;
  }
  if (raw === 'false') {
    return false;
  }
  throw new Error(`${key} must be "true" or "false"`);
}

// Express accepts a hop count or a boolean for "trust proxy".
function readTrustProxy(env: Env): boolean | number {
  const raw = env.TRUST_PROXY;
  if (raw === undefined || raw === '' || raw === 'false') {
    return false;
  }
  if (raw === 'true') {
    return true;
  }
  return readInt(env, 'TRUST_PROXY', 0);
}

function readJwtSecret(env: Env, isProduction: boolean): { secret: string; isEphemeral: boolean } {
  const secret = env.JWT_ACCESS_SECRET;
  if (secret) {
    if (secret.length < MIN_JWT_SECRET_LENGTH) {
      throw new Error(`JWT_ACCESS_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters`);
    }
    return { secret, isEphemeral: false };
  }
  if (isProduction) {
    throw new Error('JWT_ACCESS_SECRET is required in production');
  }
  // Lets the demo run with zero configuration; access tokens die on restart.
  return { secret: crypto.randomBytes(MIN_JWT_SECRET_LENGTH).toString('hex'), isEphemeral: true };
}

// 운영은 DB가 필수다. 개발·테스트에서 비워 두면 인메모리 저장소를 쓴다 (재시작하면 사라짐)
function readDatabaseUrl(env: Env, isProduction: boolean): string | null {
  const url = env.DATABASE_URL || null;
  if (!url && isProduction) {
    throw new Error('DATABASE_URL is required in production');
  }
  return url;
}

function readBcryptRounds(env: Env, isProduction: boolean): number {
  const rounds = readInt(env, 'BCRYPT_ROUNDS', DEFAULT_BCRYPT_ROUNDS);
  const min = isProduction ? MIN_BCRYPT_ROUNDS_PRODUCTION : MIN_BCRYPT_ROUNDS;
  if (rounds < min || rounds > MAX_BCRYPT_ROUNDS) {
    throw new Error(`BCRYPT_ROUNDS must be between ${min} and ${MAX_BCRYPT_ROUNDS}`);
  }
  return rounds;
}

/**
 * Builds the application config from an env-like object.
 * This is the only module that reads environment variables.
 */
export function loadConfig(env: Env) {
  const nodeEnv = env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';
  const httpsKeyPath = env.HTTPS_KEY_PATH || null;
  const httpsCertPath = env.HTTPS_CERT_PATH || null;
  if (Boolean(httpsKeyPath) !== Boolean(httpsCertPath)) {
    throw new Error('HTTPS_KEY_PATH and HTTPS_CERT_PATH must be set together');
  }
  const httpsEnabled = Boolean(httpsKeyPath);
  const jwt = readJwtSecret(env, isProduction);

  return Object.freeze({
    nodeEnv,
    isProduction,
    port: readInt(env, 'PORT', DEFAULT_PORT),
    trustProxy: readTrustProxy(env),
    https: Object.freeze({ enabled: httpsEnabled, keyPath: httpsKeyPath, certPath: httpsCertPath }),
    requireHttps: readBool(env, 'REQUIRE_HTTPS', isProduction),
    cookieSecure: readBool(env, 'COOKIE_SECURE', isProduction || httpsEnabled),
    databaseUrl: readDatabaseUrl(env, isProduction),
    // Swagger UI needs a looser CSP and lists every endpoint, so production never serves it.
    apiDocsEnabled: !isProduction,
    jwt: Object.freeze({
      accessSecret: jwt.secret,
      isEphemeralSecret: jwt.isEphemeral,
      accessTtlSeconds: readInt(env, 'JWT_ACCESS_TTL_SECONDS', DEFAULT_ACCESS_TTL_SECONDS),
      issuer: env.JWT_ISSUER || 'palettekit',
    }),
    refreshTtlSeconds: readInt(env, 'REFRESH_TTL_SECONDS', DEFAULT_REFRESH_TTL_SECONDS),
    bcryptRounds: readBcryptRounds(env, isProduction),
    transport: Object.freeze({
      privateKeyPath: env.TRANSPORT_PRIVATE_KEY_PATH || null,
      challengeTtlSeconds: readInt(
        env,
        'TRANSPORT_CHALLENGE_TTL_SECONDS',
        DEFAULT_CHALLENGE_TTL_SECONDS,
      ),
    }),
    rateLimit: Object.freeze({
      windowSeconds: readInt(env, 'RATE_LIMIT_WINDOW_SECONDS', DEFAULT_RATE_LIMIT_WINDOW_SECONDS),
      credentialMax: readInt(env, 'RATE_LIMIT_CREDENTIAL_MAX', DEFAULT_CREDENTIAL_RATE_LIMIT_MAX),
      generalMax: readInt(env, 'RATE_LIMIT_GENERAL_MAX', DEFAULT_GENERAL_RATE_LIMIT_MAX),
    }),
  });
}

export type AppConfig = ReturnType<typeof loadConfig>;

/** 프로세스 환경 변수로 설정을 만든다. `.env`는 `node --env-file-if-exists`가 읽어 둔다 */
export function loadConfigFromProcess(): AppConfig {
  return loadConfig(process.env);
}
