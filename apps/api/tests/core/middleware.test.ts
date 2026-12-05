import { describe, expect, test } from 'vitest';
import express from 'express';
import request from 'supertest';
import type { AppLogger } from '../../src/core/logger.js';
import { createRequestLogger } from '../../src/core/middleware.js';

function createRecordingLogger(): {
  logger: AppLogger;
  lines: Array<[level: string, message: string]>;
} {
  const lines: Array<[string, string]> = [];
  const logger: AppLogger = {
    info: (message) => lines.push(['info', message]),
    warn: (message) => lines.push(['warn', message]),
    error: (message) => lines.push(['error', message]),
    withContext: () => logger,
    nestLogger: false,
  };
  return { logger, lines };
}

function createLoggedApp(logger: AppLogger) {
  const app = express();
  app.use(createRequestLogger({ logger }));
  app.get('/ok', (_req, res) => {
    res.json({ accessToken: 'response-secret' });
  });
  return app;
}

describe('request logger', () => {
  test('logs the method, path, status and duration of a finished request', async () => {
    const { logger, lines } = createRecordingLogger();

    await request(createLoggedApp(logger)).get('/ok');

    expect(lines).toEqual([['info', expect.stringMatching(/^GET \/ok 200 \+\d+ms$/)]]);
  });

  test('logs a failed request as a warning', async () => {
    const { logger, lines } = createRecordingLogger();

    await request(createLoggedApp(logger)).get('/missing');

    expect(lines).toEqual([['warn', expect.stringMatching(/^GET \/missing 404 \+\d+ms$/)]]);
  });

  test('leaves the query string, headers and bodies out of the log', async () => {
    const { logger, lines } = createRecordingLogger();

    await request(createLoggedApp(logger))
      .get('/ok?token=query-secret')
      .set('Authorization', 'Bearer header-secret')
      .set('Cookie', 'refresh_token=cookie-secret');

    expect(lines).toHaveLength(1);
    expect(lines[0]?.[1]).not.toMatch(/secret/);
  });
});
