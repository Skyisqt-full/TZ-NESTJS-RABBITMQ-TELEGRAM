import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface TelegramSendResult {
  ok: boolean;
  dryRun: boolean;
  status?: number;
}

@Injectable()
export class TelegramClientService {
  private readonly logger = new Logger(TelegramClientService.name);

  constructor(private readonly config: ConfigService) {}

  async sendMessage(input: { text: string; chatId?: string }): Promise<TelegramSendResult> {
    const dryRun = this.config.get<string>('TELEGRAM_DRY_RUN', 'true') === 'true';
    const token = this.config.get<string>('TELEGRAM_BOT_TOKEN');
    const chatId = input.chatId ?? this.config.get<string>('TELEGRAM_DEFAULT_CHAT_ID');

    if (!chatId) {
      throw new Error('Telegram chatId is missing. Set chatId in event or TELEGRAM_DEFAULT_CHAT_ID in .env');
    }

    if (dryRun) {
      this.logger.log(`[DRY_RUN] Telegram message to chatId=${chatId}: ${input.text}`);
      return { ok: true, dryRun: true };
    }

    if (!token || token === 'put_your_bot_token_here') {
      throw new Error('Telegram bot token is missing. Set TELEGRAM_BOT_TOKEN in .env');
    }

    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: input.text,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      })
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Telegram API error. status=${response.status}, body=${body}`);
    }

    this.logger.log(`Telegram message sent. chatId=${chatId}`);
    return { ok: true, dryRun: false, status: response.status };
  }
}
