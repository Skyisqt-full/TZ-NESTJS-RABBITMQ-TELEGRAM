import { Module } from '@nestjs/common';
import { AppConfigModule } from '../common/app-config.module';
import { RabbitMQModule } from '../common/rabbitmq/rabbitmq.module';
import { ConsumerController } from './consumer.controller';
import { EventsConsumerService } from './events-consumer.service';

@Module({
  imports: [AppConfigModule, RabbitMQModule],
  controllers: [ConsumerController],
  providers: [EventsConsumerService]
})
export class ConsumerModule {}
