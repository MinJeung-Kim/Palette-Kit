import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  type ApiResponseOptions,
} from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';
import { ChallengeStore } from '../../core/challenge-store.js';
import type { AppConfig } from '../../core/config.js';
import { EncryptedBodyPipe } from '../../core/encrypted-body.pipe.js';
import { HTTP_STATUS } from '../../core/errors.js';
import { CredentialRateLimitGuard, GeneralRateLimitGuard } from '../../core/rate-limit.guard.js';
import { APP_CONFIG } from '../../core/tokens.js';
import { TransportCrypto, type PublicKeyInfo } from '../../core/transport-crypto.js';
import { AUTH_PATH, PURPOSE_LOGIN, PURPOSE_REGISTER } from './auth.constants.js';
import {
  ACCESS_TOKEN_SCHEME,
  EnvelopeDto,
  ErrorResponseDto,
  REFRESH_COOKIE_SCHEME,
  SessionResponseDto,
  TransportKeyDto,
  UserResponseDto,
} from './auth.docs.js';
import { AuthUserId, RequireAuthGuard } from './auth.guard.js';
import { LoginInputPipe, RegisterInputPipe } from './auth.pipes.js';
import { AuthService, type PublicUser } from './auth.service.js';
import type { Credentials } from './auth.validators.js';
import {
  clearRefreshCookie,
  readRefreshToken,
  refreshCookieOptions,
  requestContext,
  sendSession,
  type SessionResponse,
} from './session-response.js';

const ENCRYPTED_BODY_NOTE =
  'The body is an encrypted envelope (see GET /transport-key); plaintext credentials are rejected. ' +
  'Swagger UI cannot build the envelope, so use the demo client to try this endpoint.';

function errorResponse(status: number, description: string): ApiResponseOptions {
  return { status, description, type: ErrorResponseDto };
}
const TOO_MANY_REQUESTS = errorResponse(HTTP_STATUS.TOO_MANY_REQUESTS, 'Rate limit exceeded');
const INVALID_BODY = errorResponse(
  HTTP_STATUS.BAD_REQUEST,
  'Invalid envelope, expired or reused challenge, or validation failure',
);

interface TransportKeyResponse extends PublicKeyInfo {
  challenge: string;
  challengeExpiresIn: number;
}

/** HTTP layer of the auth feature: input/output only, no business logic. */
@ApiTags('auth')
@Controller(AUTH_PATH)
export class AuthController {
  // The refresh token is unreadable by scripts (httpOnly), only sent to the auth
  // routes (path) and never sent on cross-site requests (sameSite), which also
  // covers CSRF for the cookie-authenticated refresh/logout endpoints.
  private readonly cookieOptions: CookieOptions;
  private readonly challengeTtlSeconds: number;

  constructor(
    private readonly authService: AuthService,
    private readonly transportCrypto: TransportCrypto,
    private readonly challengeStore: ChallengeStore,
    @Inject(APP_CONFIG) config: AppConfig,
  ) {
    this.cookieOptions = refreshCookieOptions(config);
    this.challengeTtlSeconds = config.transport.challengeTtlSeconds;
  }

  @Get('transport-key')
  @UseGuards(GeneralRateLimitGuard)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Get the transport public key and a single-use challenge' })
  @ApiResponse({ status: HTTP_STATUS.OK, type: TransportKeyDto })
  @ApiResponse(TOO_MANY_REQUESTS)
  getTransportKey(): TransportKeyResponse {
    return {
      ...this.transportCrypto.getPublicKeyInfo(),
      challenge: this.challengeStore.issue(),
      challengeExpiresIn: this.challengeTtlSeconds,
    };
  }

  @Post('register')
  @HttpCode(HTTP_STATUS.CREATED)
  @UseGuards(CredentialRateLimitGuard)
  @ApiOperation({ summary: 'Create an account', description: ENCRYPTED_BODY_NOTE })
  @ApiBody({ type: EnvelopeDto })
  @ApiResponse({ status: HTTP_STATUS.CREATED, type: UserResponseDto })
  @ApiResponse(INVALID_BODY)
  @ApiResponse(errorResponse(HTTP_STATUS.CONFLICT, 'Email is already registered'))
  @ApiResponse(TOO_MANY_REQUESTS)
  async register(
    @Body(EncryptedBodyPipe(PURPOSE_REGISTER), RegisterInputPipe) credentials: Credentials,
    @Req() req: Request,
  ): Promise<{ user: PublicUser }> {
    return { user: await this.authService.register(credentials, requestContext(req)) };
  }

  @Post('login')
  @HttpCode(HTTP_STATUS.OK)
  @UseGuards(CredentialRateLimitGuard)
  @ApiOperation({
    summary: 'Log in',
    description: `${ENCRYPTED_BODY_NOTE} The refresh token is set as an httpOnly cookie, never returned in the body.`,
  })
  @ApiBody({ type: EnvelopeDto })
  @ApiResponse({ status: HTTP_STATUS.OK, type: SessionResponseDto })
  @ApiResponse(INVALID_BODY)
  @ApiResponse(errorResponse(HTTP_STATUS.UNAUTHORIZED, 'Email or password is incorrect'))
  @ApiResponse(TOO_MANY_REQUESTS)
  async login(
    @Body(EncryptedBodyPipe(PURPOSE_LOGIN), LoginInputPipe) credentials: Credentials,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    return sendSession(
      res,
      await this.authService.login(credentials, requestContext(req)),
      this.cookieOptions,
    );
  }

  @Post('refresh')
  @HttpCode(HTTP_STATUS.OK)
  @UseGuards(GeneralRateLimitGuard)
  @ApiCookieAuth(REFRESH_COOKIE_SCHEME)
  @ApiOperation({
    summary: 'Rotate the refresh token and issue a new access token',
    description: 'Presenting an already-rotated refresh token ends every session of the user.',
  })
  @ApiResponse({ status: HTTP_STATUS.OK, type: SessionResponseDto })
  @ApiResponse(
    errorResponse(HTTP_STATUS.UNAUTHORIZED, 'Refresh token is missing, expired or revoked'),
  )
  @ApiResponse(TOO_MANY_REQUESTS)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    try {
      const session = await this.authService.refresh(readRefreshToken(req), requestContext(req));
      return sendSession(res, session, this.cookieOptions);
    } catch (error) {
      clearRefreshCookie(res, this.cookieOptions);
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HTTP_STATUS.NO_CONTENT)
  @UseGuards(GeneralRateLimitGuard)
  @ApiCookieAuth(REFRESH_COOKIE_SCHEME)
  @ApiOperation({ summary: 'Revoke the refresh token and clear its cookie' })
  @ApiResponse({
    status: HTTP_STATUS.NO_CONTENT,
    description: 'Logged out (also when there was no session)',
  })
  @ApiResponse(TOO_MANY_REQUESTS)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.authService.logout(readRefreshToken(req), requestContext(req));
    clearRefreshCookie(res, this.cookieOptions);
  }

  @Get('me')
  @UseGuards(RequireAuthGuard)
  @ApiBearerAuth(ACCESS_TOKEN_SCHEME)
  @ApiOperation({ summary: 'Get the current user' })
  @ApiResponse({ status: HTTP_STATUS.OK, type: UserResponseDto })
  @ApiResponse(
    errorResponse(HTTP_STATUS.UNAUTHORIZED, 'Access token is missing, expired or invalid'),
  )
  async me(@AuthUserId() userId: string): Promise<{ user: PublicUser }> {
    return { user: await this.authService.getUser(userId) };
  }
}
