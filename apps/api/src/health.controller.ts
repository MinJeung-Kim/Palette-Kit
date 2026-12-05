import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

export const HEALTH_PATH = '/api/health';

/** Liveness probe for load balancers; exempt from the HTTPS requirement. */
@ApiTags('health')
@Controller()
export class HealthController {
  @Get(HEALTH_PATH)
  @ApiOperation({ summary: 'Liveness probe' })
  getHealth(): { status: string } {
    return { status: 'ok' };
  }
}
