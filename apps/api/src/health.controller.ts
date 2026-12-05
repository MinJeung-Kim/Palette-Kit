import { Controller, Get } from '@nestjs/common';

/** 상태 확인. 웹 개발 서버의 /api 프록시와 운영 헬스 체크가 쓴다 */
@Controller('health')
export class HealthController {
  @Get()
  check(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
