import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { RateLimiter } from './rate-limiter.js';
import { CREDENTIAL_RATE_LIMITER, GENERAL_RATE_LIMITER } from './tokens.js';

async function consume(limiter: RateLimiter, context: ExecutionContext): Promise<boolean> {
  const http = context.switchToHttp();
  await limiter.consume(http.getRequest<Request>(), http.getResponse<Response>());
  return true;
}

/** Strict per-IP limit for endpoints that receive credentials (register, login). */
@Injectable()
export class CredentialRateLimitGuard implements CanActivate {
  constructor(@Inject(CREDENTIAL_RATE_LIMITER) private readonly limiter: RateLimiter) {}

  canActivate(context: ExecutionContext): Promise<boolean> {
    return consume(this.limiter, context);
  }
}

/** Looser per-IP limit for the remaining auth endpoints. */
@Injectable()
export class GeneralRateLimitGuard implements CanActivate {
  constructor(@Inject(GENERAL_RATE_LIMITER) private readonly limiter: RateLimiter) {}

  canActivate(context: ExecutionContext): Promise<boolean> {
    return consume(this.limiter, context);
  }
}
