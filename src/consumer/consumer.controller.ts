import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('Consumer')
@Controller()
export class ConsumerController {
  @Get('health')
  @ApiOperation({ summary: 'Healthcheck Consumer service' })
  health(): { status: string; service: string } {
    return { status: 'ok', service: 'consumer' };
  }
}
