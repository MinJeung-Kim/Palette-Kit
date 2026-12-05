import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { AppConfig } from '../../core/config.js';
import { AppError, ERROR_CODES, HTTP_STATUS } from '../../core/errors.js';
import { PasswordHasher } from '../../core/password-hasher.js';
import { TokenService } from '../../core/token.js';
import { APP_CONFIG } from '../../core/tokens.js';
import {
  AUDIT_EVENTS,
  type AuditEvent,
  type AuditLogRepository,
} from '../audit/audit.repository.js';
import {
  AUDIT_LOG_REPOSITORY,
  REFRESH_TOKEN_REPOSITORY,
  USER_REPOSITORY,
} from './auth.constants.js';
import type { ChangePasswordInput, Credentials, DeleteAccountInput } from './auth.validators.js';
import { DuplicateEmailError } from './repositories/errors.js';
import type { RefreshTokenRepository, User, UserRepository } from './repositories/index.js';

const REFRESH_TOKEN_BYTES = 32;
const MS_PER_SECOND = 1000;

export interface PublicUser {
  id: string;
  email: string;
  createdAt: Date;
}

/** 감사 로그에 남길 요청 정보 (컨트롤러가 만든다. 서비스는 HTTP를 모른다) */
export interface RequestContext {
  ipPrefix: string | null;
}

const NO_CONTEXT: RequestContext = { ipPrefix: null };

export interface Session {
  accessToken: string;
  /** Lifetime of the access token in seconds */
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: PublicUser;
}

function invalidCredentials(): AppError {
  // Same error for "no such account" and "wrong password" to avoid account enumeration.
  return new AppError(
    HTTP_STATUS.UNAUTHORIZED,
    ERROR_CODES.INVALID_CREDENTIALS,
    'Email or password is incorrect',
  );
}

function invalidRefreshToken(): AppError {
  return new AppError(
    HTTP_STATUS.UNAUTHORIZED,
    ERROR_CODES.INVALID_REFRESH_TOKEN,
    'Refresh token is invalid or expired',
  );
}

function emailAlreadyExists(): AppError {
  return new AppError(
    HTTP_STATUS.CONFLICT,
    ERROR_CODES.EMAIL_ALREADY_EXISTS,
    'Email is already registered',
  );
}

// Refresh tokens are high-entropy random values, so a fast hash is enough to
// keep a database leak from yielding usable tokens.
function hashRefreshToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

// 로그인 실패 감사 로그에는 입력한 이메일 원문 대신 해시만 남긴다
function hashEmail(email: string): string {
  return crypto.createHash('sha256').update(email).digest('hex');
}

function toPublicUser(user: User): PublicUser {
  return { id: user.id, email: user.email, createdAt: user.createdAt };
}

/** Authentication business logic. Knows nothing about HTTP. */
@Injectable()
export class AuthService {
  private readonly refreshTtlSeconds: number;

  constructor(
    @Inject(USER_REPOSITORY) private readonly userRepository: UserRepository,
    @Inject(REFRESH_TOKEN_REPOSITORY)
    private readonly refreshTokenRepository: RefreshTokenRepository,
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLogRepository: AuditLogRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
    @Inject(APP_CONFIG) config: AppConfig,
  ) {
    this.refreshTtlSeconds = config.refreshTtlSeconds;
  }

  async register(
    { email, password }: Credentials,
    context: RequestContext = NO_CONTEXT,
  ): Promise<PublicUser> {
    if (await this.userRepository.findByEmail(email)) {
      throw emailAlreadyExists();
    }
    const passwordHash = await this.passwordHasher.hash(password);
    try {
      const user = await this.userRepository.create({ email, passwordHash });
      await this.audit(AUDIT_EVENTS.signup, user.id, context);
      return toPublicUser(user);
    } catch (error) {
      // Two concurrent registrations can both pass the lookup above.
      if (error instanceof DuplicateEmailError) {
        throw emailAlreadyExists();
      }
      throw error;
    }
  }

  async login(
    { email, password }: Credentials,
    context: RequestContext = NO_CONTEXT,
  ): Promise<Session> {
    const user = await this.userRepository.findByEmail(email);
    if (!user) {
      await this.passwordHasher.verifyAgainstDummy(password);
      await this.auditLoginFailure(email, context);
      throw invalidCredentials();
    }
    if (!(await this.passwordHasher.verify(password, user.passwordHash))) {
      await this.auditLoginFailure(email, context);
      throw invalidCredentials();
    }
    // Upgrades old hashes transparently after the cost factor is raised.
    if (this.passwordHasher.needsRehash(user.passwordHash)) {
      await this.userRepository.updatePasswordHash(
        user.id,
        await this.passwordHasher.hash(password),
      );
    }
    await this.audit(AUDIT_EVENTS.loginSuccess, user.id, context);
    return this.issueSession(user);
  }

  /** Rotates the refresh token: the presented one is revoked and a new session is issued. */
  async refresh(
    refreshToken: string | undefined,
    context: RequestContext = NO_CONTEXT,
  ): Promise<Session> {
    if (!refreshToken) {
      throw invalidRefreshToken();
    }
    const tokenHash = hashRefreshToken(refreshToken);
    const record = await this.refreshTokenRepository.findByTokenHash(tokenHash);
    if (!record) {
      throw invalidRefreshToken();
    }
    const revokedNow = record.revokedAt
      ? false
      : await this.refreshTokenRepository.revoke(tokenHash);
    if (!revokedNow) {
      // An already-rotated token came back: it may be stolen, so end every session of the user.
      await this.refreshTokenRepository.revokeAllForUser(record.userId);
      await this.audit(AUDIT_EVENTS.tokenReuse, record.userId, context);
      throw invalidRefreshToken();
    }
    if (record.expiresAt.getTime() <= Date.now()) {
      throw invalidRefreshToken();
    }
    const user = await this.userRepository.findById(record.userId);
    if (!user) {
      throw invalidRefreshToken();
    }
    return this.issueSession(user);
  }

  async logout(
    refreshToken: string | undefined,
    context: RequestContext = NO_CONTEXT,
  ): Promise<void> {
    if (!refreshToken) return;
    const tokenHash = hashRefreshToken(refreshToken);
    const record = await this.refreshTokenRepository.findByTokenHash(tokenHash);
    if (record && (await this.refreshTokenRepository.revoke(tokenHash))) {
      await this.audit(AUDIT_EVENTS.logout, record.userId, context);
    }
  }

  /**
   * 비밀번호 변경: 지금 비밀번호를 확인하고, 그 회원의 모든 리프레시 토큰을 지운 뒤
   * 이 기기에 새 세션을 발급한다. 다른 기기는 액세스 토큰이 끝나는 최대 15분 안에 끊긴다.
   */
  async changePassword(
    userId: string,
    { currentPassword, newPassword }: ChangePasswordInput,
    context: RequestContext = NO_CONTEXT,
  ): Promise<Session> {
    const user = await this.verifyPassword(userId, currentPassword);
    await this.userRepository.updatePasswordHash(
      user.id,
      await this.passwordHasher.hash(newPassword),
    );
    await this.refreshTokenRepository.deleteAllForUser(user.id);
    await this.audit(AUDIT_EVENTS.passwordChange, user.id, context);
    return this.issueSession(user);
  }

  /** 탈퇴: 비밀번호를 다시 확인하고 회원·리프레시 토큰을 지운다. 감사 로그는 회원 연결만 끊고 남긴다 */
  async deleteAccount(
    userId: string,
    { password }: DeleteAccountInput,
    context: RequestContext = NO_CONTEXT,
  ): Promise<void> {
    const user = await this.verifyPassword(userId, password);
    await this.refreshTokenRepository.deleteAllForUser(user.id);
    await this.audit(AUDIT_EVENTS.accountDelete, user.id, context);
    await this.auditLogRepository.detachUser(user.id);
    await this.userRepository.delete(user.id);
  }

  async getUser(userId: string): Promise<PublicUser> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new AppError(
        HTTP_STATUS.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED,
        'Account no longer exists',
      );
    }
    return toPublicUser(user);
  }

  private async verifyPassword(userId: string, password: string): Promise<User> {
    const user = await this.userRepository.findById(userId);
    if (!user || !(await this.passwordHasher.verify(password, user.passwordHash))) {
      throw invalidCredentials();
    }
    return user;
  }

  private async audit(event: AuditEvent, userId: string, context: RequestContext): Promise<void> {
    await this.auditLogRepository.record({ event, userId, ipPrefix: context.ipPrefix });
  }

  private async auditLoginFailure(email: string, context: RequestContext): Promise<void> {
    await this.auditLogRepository.record({
      event: AUDIT_EVENTS.loginFailure,
      userId: null,
      emailHash: hashEmail(email),
      ipPrefix: context.ipPrefix,
    });
  }

  private async issueSession(user: User): Promise<Session> {
    const refreshToken = crypto.randomBytes(REFRESH_TOKEN_BYTES).toString('hex');
    const refreshExpiresAt = new Date(Date.now() + this.refreshTtlSeconds * MS_PER_SECOND);
    await this.refreshTokenRepository.create({
      tokenHash: hashRefreshToken(refreshToken),
      userId: user.id,
      expiresAt: refreshExpiresAt,
    });
    return {
      accessToken: this.tokenService.signAccessToken({ userId: user.id }),
      expiresIn: this.tokenService.accessTtlSeconds,
      refreshToken,
      refreshExpiresAt,
      user: toPublicUser(user),
    };
  }
}
