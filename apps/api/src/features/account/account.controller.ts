import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Inject,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';

import type { AppConfig } from '../../core/config.js';
import { EncryptedBodyPipe } from '../../core/encrypted-body.pipe.js';
import { HTTP_STATUS } from '../../core/errors.js';
import { CredentialRateLimitGuard } from '../../core/rate-limit.guard.js';
import { APP_CONFIG } from '../../core/tokens.js';
import {
  ACCOUNT_PATH,
  PURPOSE_CHANGE_PASSWORD,
  PURPOSE_DELETE_ACCOUNT,
} from '../auth/auth.constants.js';
import {
  ACCESS_TOKEN_SCHEME,
  EnvelopeDto,
  ErrorResponseDto,
  SessionResponseDto,
} from '../auth/auth.docs.js';
import { AuthUserId, RequireAuthGuard } from '../auth/auth.guard.js';
import { ChangePasswordInputPipe, DeleteAccountInputPipe } from '../auth/auth.pipes.js';
import { AuthService } from '../auth/auth.service.js';
import type { ChangePasswordInput, DeleteAccountInput } from '../auth/auth.validators.js';
import {
  clearRefreshCookie,
  refreshCookieOptions,
  requestContext,
  sendSession,
  type SessionResponse,
} from '../auth/session-response.js';

/** 계정 관리 HTTP 계층: 비밀번호 변경·탈퇴. 비밀번호가 담기므로 전송 암호화 봉투만 받는다 */
@ApiTags('account')
@ApiBearerAuth(ACCESS_TOKEN_SCHEME)
@Controller(ACCOUNT_PATH)
@UseGuards(CredentialRateLimitGuard, RequireAuthGuard)
export class AccountController {
  private readonly cookieOptions: CookieOptions;

  constructor(
    private readonly authService: AuthService,
    @Inject(APP_CONFIG) config: AppConfig,
  ) {
    this.cookieOptions = refreshCookieOptions(config);
  }

  @Post('password')
  @HttpCode(HTTP_STATUS.OK)
  @ApiOperation({
    summary: 'Change password; revokes every refresh token and issues a new session here',
  })
  @ApiBody({ type: EnvelopeDto })
  @ApiResponse({ status: HTTP_STATUS.OK, type: SessionResponseDto })
  @ApiResponse({ status: HTTP_STATUS.UNAUTHORIZED, type: ErrorResponseDto })
  async changePassword(
    @AuthUserId() userId: string,
    @Body(EncryptedBodyPipe(PURPOSE_CHANGE_PASSWORD), ChangePasswordInputPipe)
    input: ChangePasswordInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    const session = await this.authService.changePassword(userId, input, requestContext(req));
    return sendSession(res, session, this.cookieOptions);
  }

  @Delete()
  @HttpCode(HTTP_STATUS.NO_CONTENT)
  @ApiOperation({ summary: 'Delete the account after confirming the password' })
  @ApiBody({ type: EnvelopeDto })
  @ApiResponse({ status: HTTP_STATUS.NO_CONTENT })
  @ApiResponse({ status: HTTP_STATUS.UNAUTHORIZED, type: ErrorResponseDto })
  async deleteAccount(
    @AuthUserId() userId: string,
    @Body(EncryptedBodyPipe(PURPOSE_DELETE_ACCOUNT), DeleteAccountInputPipe)
    input: DeleteAccountInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.authService.deleteAccount(userId, input, requestContext(req));
    clearRefreshCookie(res, this.cookieOptions);
  }
}
