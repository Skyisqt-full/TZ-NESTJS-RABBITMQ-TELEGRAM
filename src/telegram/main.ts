import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { getNumberEnv } from '../common/config/number-env';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { TelegramModule } from './telegram.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(TelegramModule);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true
    })
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Telegram Service')
    .setDescription('Сервис отправки уведомлений через Telegram Bot API')
    .setVersion('1.0.0')
    .build();

  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, swaggerDocument);

  const config = app.get(ConfigService);
  const port = getNumberEnv(config, 'TELEGRAM_PORT', 3003);
  await app.listen(port, '0.0.0.0');
}

void bootstrap();
