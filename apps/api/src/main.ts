import { createApp } from './app.js';
import { loadConfigFromProcess } from './core/config.js';
import { createLogger } from './core/logger.js';

async function main(): Promise<void> {
  const config = loadConfigFromProcess();
  // Colored text while developing, JSON lines where logs are collected.
  const logger = createLogger({ json: config.isProduction });
  const app = await createApp({ config, logger });

  if (config.jwt.isEphemeralSecret) {
    logger.warn(
      'JWT_ACCESS_SECRET is not set; using a random secret that changes on every restart',
    );
  }
  if (!config.transport.privateKeyPath) {
    logger.warn(
      'TRANSPORT_PRIVATE_KEY_PATH is not set; using an RSA key pair that changes on every restart',
    );
  }
  if (!config.https.enabled && !config.requireHttps) {
    logger.warn('Serving plain HTTP without an HTTPS requirement; acceptable on localhost only');
  }

  await app.listen(config.port);
  logger.info('Server started', {
    url: `${config.https.enabled ? 'https' : 'http'}://localhost:${config.port}`,
    env: config.nodeEnv,
  });
}

main().catch((error: unknown) => {
  createLogger().error('Server failed to start', {
    stack: error instanceof Error ? error.stack : String(error),
  });
  process.exitCode = 1;
});
