import 'reflect-metadata';

import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module.js';

/** 모든 엔드포인트의 경로 접두사 (docs/architecture/api.md) */
export const API_PREFIX = 'api';

/**
 * 조립 지점: Nest 앱을 만들고 공통 설정을 건다. 테스트도 이 함수로 앱을 만든다.
 * 웹과 같은 출처로 두므로 CORS는 열지 않는다.
 */
export async function createApp(): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix(API_PREFIX);
  return app;
}
