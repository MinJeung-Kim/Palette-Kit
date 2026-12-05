import { Module, type DynamicModule } from '@nestjs/common';
import type { AppConfig } from './core/config.js';
import { CoreModule } from './core/core.module.js';
import type { AppLogger } from './core/logger.js';
import { AuthModule } from './features/auth/auth.module.js';
import type { Repositories } from './features/auth/repositories/index.js';
import { HealthController } from './health.controller.js';

export interface AppDependencies {
  config: AppConfig;
  repositories: Repositories;
  logger: AppLogger;
}

/** Root module. Dependencies are passed in so every application instance is isolated. */
@Module({})
export class AppModule {
  static register({ config, repositories, logger }: AppDependencies): DynamicModule {
    return {
      module: AppModule,
      imports: [CoreModule.register({ config, logger }), AuthModule.register(repositories)],
      controllers: [HealthController],
    };
  }
}
