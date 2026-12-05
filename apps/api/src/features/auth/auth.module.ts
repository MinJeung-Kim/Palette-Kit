import { Module, type DynamicModule } from '@nestjs/common';
import { AccountController } from '../account/account.controller.js';
import {
  AUDIT_LOG_REPOSITORY,
  REFRESH_TOKEN_REPOSITORY,
  USER_REPOSITORY,
} from './auth.constants.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import type { Repositories } from './repositories/index.js';

/** 인증·계정 기능: controller → service → repositories. 계정 컨트롤러는 같은 서비스를 쓴다 */
@Module({})
export class AuthModule {
  static register(repositories: Repositories): DynamicModule {
    return {
      module: AuthModule,
      controllers: [AuthController, AccountController],
      providers: [
        { provide: USER_REPOSITORY, useValue: repositories.userRepository },
        { provide: REFRESH_TOKEN_REPOSITORY, useValue: repositories.refreshTokenRepository },
        { provide: AUDIT_LOG_REPOSITORY, useValue: repositories.auditLogRepository },
        AuthService,
      ],
    };
  }
}
