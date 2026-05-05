import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { PublishNotificationDto } from './dto/publish-notification.dto';
import { ProducerService } from './producer.service';

@ApiTags('Producer')
@Controller()
export class ProducerController {
  constructor(private readonly producerService: ProducerService) {}

  @Get('health')
  @ApiOperation({ summary: 'Healthcheck Producer service' })
  health(): { status: string; service: string } {
    return { status: 'ok', service: 'producer' };
  }

  @Post('events')
  @ApiOperation({ summary: 'Отправить событие notification.created в RabbitMQ' })
  @ApiBody({ type: PublishNotificationDto })
  @ApiResponse({ status: 201, description: 'Событие опубликовано в RabbitMQ' })
  async publish(@Body() dto: PublishNotificationDto): Promise<{ status: 'published'; eventId: string }> {
    return this.producerService.publishNotification(dto);
  }
}
