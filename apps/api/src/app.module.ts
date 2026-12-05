import { Module } from '@nestjs/common';

import { HealthController } from './health.controller.js';

/** 루트 모듈. 인증·연결 등 기능 모듈은 이후 이슈에서 더한다 (#52) */
@Module({ controllers: [HealthController] })
export class AppModule {}
