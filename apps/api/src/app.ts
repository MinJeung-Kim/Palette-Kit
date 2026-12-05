import 'reflect-metadata';
import fs from 'node:fs';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { API_DOCS_PATH, isApiDocsPath, setupApiDocs } from './api-docs.js';
import { AppModule } from './app.module.js';
import type { AppConfig } from './core/config.js';
import { createLogger, type AppLogger } from './core/logger.js';
import {
  createJsonBodyParser,
  createRequestLogger,
  createRequireHttps,
} from './core/middleware.js';
import { createRepositories, type Repositories } from './features/auth/repositories/index.js';
import { HEALTH_PATH } from './health.controller.js';

const JSON_BODY_LIMIT = '10kb';
const REQUEST_LOG_CONTEXT = 'HTTP';

interface CreateAppOptions {
  config: AppConfig;
  repositories?: Repositories;
  logger?: AppLogger;
}

function readHttpsOptions(config: AppConfig): { key: Buffer; cert: Buffer } | undefined {
  const { keyPath, certPath } = config.https;
  if (!keyPath || !certPath) {
    return undefined;
  }
  return { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) };
}

/**
 * Composition root: builds the Nest application and registers the HTTP middleware
 * that must run before routing. Call `listen()` (or `init()` in tests) on the result.
 */
export async function createApp({
  config,
  repositories = createRepositories(config),
  logger = createLogger(),
}: CreateAppOptions): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.register({ config, repositories, logger }),
    {
      // Startup failures reject this call instead of ending the process inside Nest.
      abortOnError: false,
      // The JSON body parser below replaces Nest's, which has no size limit of ours.
      bodyParser: false,
      // Framework messages go through the application logger's output.
      logger: logger.nestLogger,
      httpsOptions: readHttpsOptions(config),
    },
  );
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  app.use(createRequestLogger({ logger: logger.withContext(REQUEST_LOG_CONTEXT) }));

  // Over plain-HTTP localhost `upgradeInsecureRequests` would break the pages' own requests.
  const upgradeInsecureRequests = config.requireHttps ? [] : null;
  const strictHeaders = helmet({
    contentSecurityPolicy: { directives: { styleSrc: ["'self'"], upgradeInsecureRequests } },
  });
  // Swagger UI ships inline styles, so only its own pages get a policy that allows them.
  const apiDocsHeaders = helmet({
    contentSecurityPolicy: {
      directives: { styleSrc: ["'self'", "'unsafe-inline'"], upgradeInsecureRequests },
    },
  });
  app.use((req: Request, res: Response, next: NextFunction) => {
    const headers =
      config.apiDocsEnabled && isApiDocsPath(req.path) ? apiDocsHeaders : strictHeaders;
    headers(req, res, next);
  });
  if (config.requireHttps) {
    app.use(createRequireHttps({ exemptPaths: [HEALTH_PATH] }));
  }
  app.use(createJsonBodyParser({ limit: JSON_BODY_LIMIT }));
  app.use(cookieParser());
  if (config.apiDocsEnabled) {
    setupApiDocs(app);
    logger.info(`API docs are served at ${API_DOCS_PATH}`);
  }
  return app;
}
