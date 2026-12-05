import { ConsoleLogger, type LoggerService } from '@nestjs/common';

type LogMeta = Record<string, unknown>;

const DEFAULT_CONTEXT = 'App';

export interface AppLogger {
  info(message: string, meta?: LogMeta): void;
  warn(message: string, meta?: LogMeta): void;
  /** A `stack` entry in `meta` is printed as a stack trace. */
  error(message: string, meta?: LogMeta): void;
  /** Same output, labelled with another context (the bracketed name on each line). */
  withContext(context: string): AppLogger;
  /** Given to Nest so framework messages share this output; `false` when silent. */
  readonly nestLogger: LoggerService | false;
}

interface LoggerOptions {
  /** Print nothing (tests). */
  silent?: boolean;
  /** One JSON object per line instead of Nest's colored text; use it where logs are collected. */
  json?: boolean;
}

const SILENT_LOGGER: AppLogger = Object.freeze({
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  withContext: () => SILENT_LOGGER,
  nestLogger: false,
});

function withMeta(message: string, meta?: LogMeta): string {
  return meta && Object.keys(meta).length > 0 ? `${message} ${JSON.stringify(meta)}` : message;
}

function bind(nestLogger: ConsoleLogger, context: string): AppLogger {
  return {
    info: (message, meta) => nestLogger.log(withMeta(message, meta), context),
    warn: (message, meta) => nestLogger.warn(withMeta(message, meta), context),
    error: (message, meta) => {
      const { stack, ...rest } = meta ?? {};
      nestLogger.error(
        withMeta(message, rest),
        typeof stack === 'string' ? stack : undefined,
        context,
      );
    },
    withContext: (nextContext) => bind(nestLogger, nextContext),
    nestLogger,
  };
}

/**
 * Application logger on top of Nest's console logger, so application and
 * framework messages look the same. The only module that writes log output.
 * Never pass passwords, tokens or decrypted request bodies as meta.
 */
export function createLogger(options?: LoggerOptions): AppLogger {
  if (options?.silent) {
    return SILENT_LOGGER;
  }
  return bind(new ConsoleLogger({ json: Boolean(options?.json) }), DEFAULT_CONTEXT);
}
