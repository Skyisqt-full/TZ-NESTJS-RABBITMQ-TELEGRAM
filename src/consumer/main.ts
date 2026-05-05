import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { getNumberEnv } from '../common/config/number-env';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ConsumerModule } from './consumer.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(ConsumerModule);

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Consumer Service')
    .setDescription('RabbitMQ consumer: получает события и отправляет задания в Telegram queue')
    .setVersion('1.0.0')
    .build();

  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, swaggerDocument);

  const config = app.get(ConfigService);
  const port = getNumberEnv(config, 'CONSUMER_PORT', 3002);
  await app.listen(port, '0.0.0.0');
}

void bootstrap();
