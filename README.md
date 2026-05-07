# Supply request backend (NestJS + PostgreSQL + Prisma)

## Переменные окружения

Смотри `.env.example`.

- `DATABASE_URL`: строка подключения Postgres (нужна Prisma)
- `PORT`: порт HTTP сервера (по умолчанию `3000`)
- `UPLOADS_DIR`: папка для файлов (по умолчанию `uploads`, относительно корня проекта)

## Установка

```bash
npm install
```

## Prisma / миграции

```bash
# применить миграции (dev)
npx prisma migrate dev

# сгенерировать Prisma Client (обычно вызывается автоматом, но можно руками)
npx prisma generate
```

## Запуск

```bash
# dev (watch)
npm run start:dev

# prod
npm run build
npm run start:prod
```

## Swagger (OpenAPI)

После запуска документация доступна по:

- UI: `GET /api`
- JSON: `GET /api-json`

## Uploads (Word/PDF)

Файлы сохраняются в папку `UPLOADS_DIR` (по умолчанию `./uploads`), и раздаются статикой:

- `GET /uploads/<filename>`
