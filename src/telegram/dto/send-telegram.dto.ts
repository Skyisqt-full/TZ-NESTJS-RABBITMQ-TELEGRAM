import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class SendTelegramDto {
  @ApiProperty({ example: 'Тестовое сообщение напрямую в Telegram service' })
  @IsString()
  @MaxLength(3500)
  text!: string;

  @ApiPropertyOptional({
    example: '123456789',
    description: 'Если не указать, будет использован TELEGRAM_DEFAULT_CHAT_ID'
  })
  @IsOptional()
  @IsString()
  chatId?: string;
}
