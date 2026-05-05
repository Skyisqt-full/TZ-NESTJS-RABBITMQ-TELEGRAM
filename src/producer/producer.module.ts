import { Module } from '@nestjs/common';
import { AppConfigModule } from '../common/app-config.module';
import { RabbitMQModule } from '../common/rabbitmq/rabbitmq.module';
import { ProducerController } from './producer.controller';
import { ProducerService } from './producer.service';

@Module({
  imports: [AppConfigModule, RabbitMQModule],
  controllers: [ProducerController],
  providers: [ProducerService]
})
export class ProducerModule {}
