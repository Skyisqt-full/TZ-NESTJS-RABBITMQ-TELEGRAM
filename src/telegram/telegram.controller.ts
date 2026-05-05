import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SendTelegramDto } from './dto/send-telegram.dto';
import { TelegramClientService } from './telegram-client.service';

@ApiTags('Telegram')
@Controller()
export class TelegramController {
  constructor(private readonly telegramClient: TelegramClientService) {}

  @Get('health')
  @ApiOperation({ summary: 'Healthcheck Telegram service' })
  health(): { status: string; service: string } {
    return { status: 'ok', service: 'telegram' };
  }

  @Post('telegram/test')
  @ApiOperation({ summary: 'Отправить тестовое сообщение напрямую через Telegram service' })
  @ApiBody({ type: SendTelegramDto })
  @ApiResponse({ status: 201, description: 'Сообщение отправлено или залогировано в DRY_RUN режиме' })
  async sendTest(@Body() dto: SendTelegramDto): Promise<{ status: 'sent'; dryRun: boolean }> {
    const result = await this.telegramClient.sendMessage({
      text: dto.text,
      chatId: dto.chatId
    });

    return {
      status: 'sent',
      dryRun: result.dryRun
    };
  }
}
