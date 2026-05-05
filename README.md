# Nest.js + RabbitMQ + Telegram API microservices

Проект по тестовому заданию: микросервисная архитектура на Nest.js, RabbitMQ и Telegram Bot API.

## Что внутри

```text
Producer Service  ->  RabbitMQ events.notification.queue
                         ↓
Consumer Service  ->  RabbitMQ telegram.notification.queue
                         ↓
Telegram Service  ->  Telegram Bot API / DRY_RUN логирование
```

### Сервисы

1. **Producer Service**
   - HTTP API `POST /events`.
   - Генерирует или принимает `eventId` UUID.
   - Сериализует событие в JSON.
   - Публикует сообщение в RabbitMQ через confirm channel.
   - Делает retry при временных ошибках публикации.
   - Swagger: `http://localhost:3001/docs`.

2. **Consumer Service**
   - Читает события из RabbitMQ.
   - Использует ручной `ack`.
   - Проверяет идемпотентность через `eventId`.
   - При ошибке отправляет сообщение в retry queue.
   - После лимита retry отправляет сообщение в DLQ.
   - Логирует успехи и ошибки.
   - Swagger/health: `http://localhost:3002/docs`.

3. **Telegram Service**
   - Читает задания из RabbitMQ.
   - Отправляет уведомления через Telegram Bot API.
   - Поддерживает `TELEGRAM_DRY_RUN=true`, чтобы тестировать без реального токена.
   - Имеет прямой тестовый endpoint `POST /telegram/test`.
   - Swagger: `http://localhost:3003/docs`.

## Быстрый запуск в VS Code PowerShell

### 1. Распаковать архив и открыть папку

```powershell
cd путь\к\папке\nestjs-rabbitmq-telegram
code .
```

### 2. Проверить `.env`

В архиве уже есть `.env` для запуска через Docker.

Для первого запуска можно оставить так:

```env
TELEGRAM_DRY_RUN=true
```

В этом режиме сообщения не отправляются в реальный Telegram, а логируются в контейнере `nest-telegram`.

### 3. Запустить Docker Compose

```powershell
docker compose up --build
```

После запуска будут доступны:

| Что | Адрес |
|---|---|
| Producer Swagger | `http://localhost:3001/docs` |
| Consumer Swagger | `http://localhost:3002/docs` |
| Telegram Swagger | `http://localhost:3003/docs` |
| RabbitMQ Management | `http://localhost:15672` |

RabbitMQ логин/пароль:

```text
guest / guest
```

### 4. Отправить событие через PowerShell

```powershell
Invoke-RestMethod `
  -Method Post `
  -Uri "http://localhost:3001/events" `
  -ContentType "application/json" `
  -Body '{"message":"Тестовое уведомление из Producer","chatId":"123456789","metadata":{"source":"powershell"}}'
```

Ожидаемый ответ:

```json
{
  "status": "published",
  "eventId": "uuid-события"
}
```

Дальше цепочка такая:

```text
Producer публикует событие → Consumer обрабатывает → Telegram service логирует/отправляет сообщение
```

### 5. Смотреть логи

В отдельном PowerShell:

```powershell
docker compose logs -f producer
```

```powershell
docker compose logs -f consumer
```

```powershell
docker compose logs -f telegram
```

## Запуск с реальной отправкой в Telegram

1. Создать бота через BotFather.
2. Получить bot token.
3. Узнать свой `chat_id`.
4. В `.env` поменять:

```env
TELEGRAM_DRY_RUN=false
TELEGRAM_BOT_TOKEN=ваш_токен_бота
TELEGRAM_DEFAULT_CHAT_ID=ваш_chat_id
```

После этого можно отправлять событие без `chatId` в теле запроса:

```powershell
Invoke-RestMethod `
  -Method Post `
  -Uri "http://localhost:3001/events" `
  -ContentType "application/json" `
  -Body '{"message":"Сообщение реально уйдёт в Telegram","metadata":{"env":"prod-test"}}'
```

## Локальный запуск без Docker для Nest.js сервисов

RabbitMQ всё равно удобнее поднять через Docker:

```powershell
docker compose up rabbitmq
```

В `.env` для локального запуска Nest.js сервисов поменять RabbitMQ URL:

```env
RABBITMQ_URL=amqp://guest:guest@localhost:5672
```

Установить зависимости:

```powershell
npm install
```

Запустить сервисы в трёх терминалах:

```powershell
npm run start:dev:producer
```

```powershell
npm run start:dev:consumer
```

```powershell
npm run start:dev:telegram
```

## Тесты

```powershell
npm install
npm test
```

Покрытие:

```powershell
npm run test:cov
```

## Основные очереди RabbitMQ

| Queue | Назначение |
|---|---|
| `events.notification.queue` | Основная очередь событий от Producer |
| `events.notification.retry.queue` | Retry очередь Consumer service |
| `events.notification.dlq` | Dead-letter очередь Consumer service |
| `telegram.notification.queue` | Основная очередь заданий для Telegram service |
| `telegram.notification.retry.queue` | Retry очередь Telegram service |
| `telegram.notification.dlq` | Dead-letter очередь Telegram service |

## Пример payload для Producer

```json
{
  "eventId": "11111111-1111-4111-8111-111111111111",
  "message": "Заказ #128 готов к обработке",
  "chatId": "123456789",
  "type": "notification.created",
  "metadata": {
    "source": "crm",
    "priority": "high"
  }
}
```

`eventId` можно не передавать — Producer создаст UUID сам.

## Если что-то не запускается

### Проверить контейнеры

```powershell
docker compose ps
```

### Пересобрать полностью

```powershell
docker compose down -v
```

```powershell
docker compose up --build
```

### Проверить RabbitMQ

Открыть:

```text
http://localhost:15672
```

Логин/пароль:

```text
guest / guest
```

Во вкладке Queues должны появиться очереди из таблицы выше.
