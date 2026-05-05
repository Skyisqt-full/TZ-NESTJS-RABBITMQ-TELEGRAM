import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class PublishNotificationDto {
  @ApiPropertyOptional({
    description: 'Можно передать свой UUID для идемпотентности. Если не передать — сервис сгенерирует сам.'
  })
  @IsOptional()
  @IsUUID('4')
  eventId?: string;

  @ApiProperty({
    example: 'Новый заказ #128 готов к обработке',
    description: 'Текст будущего уведомления'
  })
  @IsString()
  @MaxLength(3500)
  message!: string;

  @ApiPropertyOptional({
    example: '123456789',
    description: 'Telegram chat_id. Если не передать, Telegram service возьмёт TELEGRAM_DEFAULT_CHAT_ID.'
  })
  @IsOptional()
  @IsString()
  chatId?: string;

  @ApiPropertyOptional({
    example: 'notification.created',
    default: 'notification.created'
  })
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional({
    example: { source: 'crm', priority: 'high' },
    type: Object
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
