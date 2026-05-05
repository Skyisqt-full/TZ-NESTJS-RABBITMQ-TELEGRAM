import { Module } from '@nestjs/common';
import { AppConfigModule } from '../common/app-config.module';
import { RabbitMQModule } from '../common/rabbitmq/rabbitmq.module';
import { TelegramController } from './telegram.controller';
import { TelegramClientService } from './telegram-client.service';
import { TelegramEventsConsumerService } from './telegram-events-consumer.service';

@Module({
  imports: [AppConfigModule, RabbitMQModule],
  controllers: [TelegramController],
  providers: [TelegramClientService, TelegramEventsConsumerService]
})
export class TelegramModule {}
