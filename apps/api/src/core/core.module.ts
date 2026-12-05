import fs from 'node:fs';
import { Global, Module, type DynamicModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AppExceptionFilter } from './app-exception.filter.js';
import { ChallengeStore } from './challenge-store.js';
import type { AppConfig } from './config.js';
import type { AppLogger } from './logger.js';
import { PasswordHasher } from './password-hasher.js';
import { RateLimiter } from './rate-limiter.js';
import { TokenService } from './token.js';
import { APP_CONFIG, APP_LOGGER, CREDENTIAL_RATE_LIMITER, GENERAL_RATE_LIMITER } from './tokens.js';
import { TransportCrypto } from './transport-crypto.js';

const MS_PER_SECOND = 1000;

function readTransportPrivateKey(config: AppConfig): string | null {
  return config.transport.privateKeyPath
    ? fs.readFileSync(config.transport.privateKeyPath, 'utf8')
    : null;
}

/**
 * Provides the config, the logger and the library wrappers to every module.
 * Each provider is built from the given config, so every application instance
 * owns its own keys, challenges and rate-limit counters.
 */
@Global()
@Module({})
export class CoreModule {
  static register({ config, logger }: { config: AppConfig; logger: AppLogger }): DynamicModule {
    const rateLimitWindowMs = config.rateLimit.windowSeconds * MS_PER_SECOND;
    return {
      module: CoreModule,
      providers: [
        { provide: APP_CONFIG, useValue: config },
        { provide: APP_LOGGER, useValue: logger },
        { provide: APP_FILTER, useClass: AppExceptionFilter },
        {
          provide: PasswordHasher,
          useFactory: () => new PasswordHasher({ rounds: config.bcryptRounds }),
        },
        {
          provide: TokenService,
          useFactory: () =>
            new TokenService({
              secret: config.jwt.accessSecret,
              ttlSeconds: config.jwt.accessTtlSeconds,
              issuer: config.jwt.issuer,
            }),
        },
        {
          provide: TransportCrypto,
          useFactory: () => new TransportCrypto({ privateKeyPem: readTransportPrivateKey(config) }),
        },
        {
          provide: ChallengeStore,
          useFactory: () =>
            new ChallengeStore({ ttlMs: config.transport.challengeTtlSeconds * MS_PER_SECOND }),
        },
        {
          provide: CREDENTIAL_RATE_LIMITER,
          useFactory: () =>
            new RateLimiter({ windowMs: rateLimitWindowMs, max: config.rateLimit.credentialMax }),
        },
        {
          provide: GENERAL_RATE_LIMITER,
          useFactory: () =>
            new RateLimiter({ windowMs: rateLimitWindowMs, max: config.rateLimit.generalMax }),
        },
      ],
      exports: [
        APP_CONFIG,
        APP_LOGGER,
        PasswordHasher,
        TokenService,
        TransportCrypto,
        ChallengeStore,
        CREDENTIAL_RATE_LIMITER,
        GENERAL_RATE_LIMITER,
      ],
    };
  }
}
