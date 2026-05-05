import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { RabbitMQPublisher } from './rabbitmq.publisher';

@Module({
  imports: [ConfigModule],
  providers: [RabbitMQPublisher],
  exports: [RabbitMQPublisher]
})
export class RabbitMQModule {}
