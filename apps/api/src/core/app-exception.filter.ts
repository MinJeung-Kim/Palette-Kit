import {
  Catch,
  Inject,
  NotFoundException,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AppError, ERROR_CODES, HTTP_STATUS, type ErrorCode, type ErrorDetail } from './errors.js';
import type { AppLogger } from './logger.js';
import { APP_LOGGER } from './tokens.js';

interface ErrorBody {
  code: ErrorCode;
  message: string;
  details?: ErrorDetail[];
}

function toAppError(error: unknown): AppError | null {
  if (error instanceof AppError) {
    return error;
  }
  // Raised by Nest when no route matches.
  if (error instanceof NotFoundException) {
    return new AppError(HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND, 'Resource not found');
  }
  return null;
}

/**
 * Converts every error into `{ error: { code, message, details? } }`.
 * Unknown errors are logged and reported without internals.
 */
@Catch()
export class AppExceptionFilter implements ExceptionFilter {
  constructor(@Inject(APP_LOGGER) private readonly logger: AppLogger) {}

  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const appError = toAppError(error);
    if (!appError) {
      this.logger.error('Unhandled error', {
        method: req.method,
        path: req.path,
        stack: error instanceof Error ? error.stack : undefined,
      });
      res.status(HTTP_STATUS.INTERNAL_ERROR).json({
        error: { code: ERROR_CODES.INTERNAL_ERROR, message: 'Internal server error' },
      });
      return;
    }
    const body: ErrorBody = { code: appError.code, message: appError.message };
    if (appError.details) {
      body.details = appError.details;
    }
    res.status(appError.status).json({ error: body });
  }
}
