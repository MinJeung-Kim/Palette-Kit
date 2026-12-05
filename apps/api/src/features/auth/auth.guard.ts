import {
  createParamDecorator,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { AppError, ERROR_CODES, HTTP_STATUS } from '../../core/errors.js';
import { TokenService, type AccessTokenSubject } from '../../core/token.js';

const BEARER_PREFIX = 'Bearer ';

interface AuthenticatedRequest extends Request {
  auth?: AccessTokenSubject;
}

/**
 * Requires a valid access token and stores its subject on the request.
 * Apply it with `@UseGuards(RequireAuthGuard)` to every protected route.
 */
@Injectable()
export class RequireAuthGuard implements CanActivate {
  constructor(private readonly tokenService: TokenService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = req.get('authorization') || '';
    if (!header.startsWith(BEARER_PREFIX)) {
      throw new AppError(
        HTTP_STATUS.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED,
        'Access token is required',
      );
    }
    req.auth = this.tokenService.verifyAccessToken(header.slice(BEARER_PREFIX.length));
    return true;
  }
}

/** Injects the id of the user authenticated by `RequireAuthGuard`. */
export const AuthUserId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const { auth } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!auth) {
      throw new Error('AuthUserId requires RequireAuthGuard on the route');
    }
    return auth.userId;
  },
);
