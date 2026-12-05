import express, { type RequestHandler } from 'express';
import { AppError, ERROR_CODES, HTTP_STATUS } from './errors.js';
import type { AppLogger } from './logger.js';

const NS_PER_MS = 1_000_000n;
const BODY_PARSE_FAILED = 'entity.parse.failed';
const BODY_TOO_LARGE = 'entity.too.large';

/**
 * Rejects requests that did not arrive over TLS (directly or via a trusted proxy).
 * @param options.exemptPaths paths load balancers must be able to probe over plain HTTP
 */
export function createRequireHttps({
  exemptPaths,
}: {
  exemptPaths: readonly string[];
}): RequestHandler {
  return (req, _res, next) => {
    if (req.secure || exemptPaths.includes(req.path)) {
      next();
      return;
    }
    next(new AppError(HTTP_STATUS.FORBIDDEN, ERROR_CODES.HTTPS_REQUIRED, 'HTTPS is required'));
  };
}

/**
 * Logs one line per finished request: method, path, status and duration.
 * The query string, headers and bodies are left out so no token or password reaches the log.
 */
export function createRequestLogger({ logger }: { logger: AppLogger }): RequestHandler {
  return (req, res, next) => {
    const startedAt = process.hrtime.bigint();
    // Read now: routers rewrite `req.url` while the request travels through them.
    const { method, path } = req;
    res.on('finish', () => {
      const durationMs = Number((process.hrtime.bigint() - startedAt) / NS_PER_MS);
      const line = `${method} ${path} ${res.statusCode} +${durationMs}ms`;
      if (res.statusCode >= HTTP_STATUS.BAD_REQUEST) {
        logger.warn(line);
      } else {
        logger.info(line);
      }
    });
    next();
  };
}

function toBodyError(error: unknown): unknown {
  const type =
    error !== null && typeof error === 'object' && 'type' in error ? error.type : undefined;
  if (type === BODY_PARSE_FAILED) {
    return new AppError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.INVALID_JSON,
      'Request body is not valid JSON',
    );
  }
  if (type === BODY_TOO_LARGE) {
    return new AppError(
      HTTP_STATUS.PAYLOAD_TOO_LARGE,
      ERROR_CODES.PAYLOAD_TOO_LARGE,
      'Request body is too large',
    );
  }
  return error;
}

/** JSON body parser with a size limit that reports its failures as AppErrors. */
export function createJsonBodyParser({ limit }: { limit: string }): RequestHandler {
  const parseJson = express.json({ limit });
  return (req, res, next) => {
    parseJson(req, res, (error?: unknown) => {
      if (error) {
        next(toBodyError(error));
        return;
      }
      next();
    });
  };
}
