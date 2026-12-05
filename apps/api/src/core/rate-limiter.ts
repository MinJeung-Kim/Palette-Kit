import type { Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { AppError, ERROR_CODES, HTTP_STATUS } from './errors.js';

interface RateLimiterOptions {
  windowMs: number;
  max: number;
}

/**
 * Per-IP rate limiting. The only module that imports express-rate-limit.
 * Counters live in process memory; pass a shared `store` to `rateLimit` here
 * when running more than one server instance.
 */
export class RateLimiter {
  private readonly middleware: ReturnType<typeof rateLimit>;

  constructor({ windowMs, max }: RateLimiterOptions) {
    this.middleware = rateLimit({
      windowMs,
      max,
      standardHeaders: true,
      legacyHeaders: false,
      handler: (_req, _res, next) => {
        next(
          new AppError(
            HTTP_STATUS.TOO_MANY_REQUESTS,
            ERROR_CODES.TOO_MANY_REQUESTS,
            'Too many requests; try again later',
          ),
        );
      },
    });
  }

  /** Counts the request and rejects with an AppError once the client is over the limit. */
  consume(req: Request, res: Response): Promise<void> {
    return new Promise((resolve, reject) => {
      this.middleware(req, res, (error?: unknown) => (error ? reject(error) : resolve()));
    });
  }
}
