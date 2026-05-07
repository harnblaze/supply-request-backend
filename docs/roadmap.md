# Roadmap (Backend) — трекер заявок на закупку

Цель: с нуля собрать **работающий backend** на **NestJS + PostgreSQL + Prisma** с загрузкой/раздачей файлов из **`/uploads`** и бизнес-логикой автопереходов статусов (заявка ↔ счета ↔ материалы).  
На этом этапе **не делаем** тестирование и деплой.

## 0) Инициализация репозитория и окружения

- [x] Создать NestJS проект (Nest CLI) в текущем репозитории (backend).
- [x] Настроить TypeScript strict (если не включено по умолчанию) и базовый ESLint/Prettier (nest defaults ок).
- [ ] Добавить `.env` (не коммитить) и `.env.example`:
  - [x] `DATABASE_URL=postgresql://...`
  - [x] `PORT=3000`
  - [x] `UPLOADS_DIR=uploads` (локальная папка в корне проекта)
- [x] Поднять PostgreSQL (локально/через docker-compose) и проверить подключение по `DATABASE_URL`.

## 1) Prisma: схема данных, миграции, клиент

- [x] Установить Prisma: `prisma`, `@prisma/client`.
- [x] Инициализировать Prisma (`prisma init`) и подключить `DATABASE_URL`.
- [x] Prisma Client (Prisma 7): настроить подключение к Postgres через `@prisma/adapter-pg` (DATABASE_URL берём из `.env`).
- [x] Описать `prisma/schema.prisma`:
  - [x] `model Application`:
    - [x] `id String @id @default(uuid()) @db.Uuid`
    - [x] `applicationNumber String?`
    - [x] `createdAt DateTime @default(now())`
    - [x] `status ApplicationStatus @default(DRAFT)`
    - [x] `wordFile String?`
    - [x] `comment String?`
    - [x] `invoices Invoice[]`
    - [x] `materials Material[]`
  - [x] `model Invoice`:
    - [x] `id String @id @default(uuid()) @db.Uuid`
    - [x] `applicationId String @db.Uuid`
    - [x] `application Application @relation(fields: [applicationId], references: [id], onDelete: Cascade)`
    - [x] `supplier String`
    - [x] `amount Decimal @db.Decimal(14,2)`
    - [x] `pdfFile String?`
    - [x] `status InvoiceStatus @default(NEW)`
    - [x] `paidAt DateTime?`
    - [x] Индексы по `applicationId`, `status`
  - [x] `model Material`:
    - [x] `id String @id @default(uuid()) @db.Uuid`
    - [x] `applicationId String @db.Uuid`
    - [x] `application Application @relation(fields: [applicationId], references: [id], onDelete: Cascade)`
    - [x] `name String`
    - [x] `orderedQuantity Int`
    - [x] `deliveredQuantity Int @default(0)`
    - [x] `deliveryStatus DeliveryStatus @default(NOT_DELIVERED)`
    - [x] `deliveredAt DateTime?`
    - [x] Индексы по `applicationId`, `name`, `deliveryStatus`
  - [x] Enum’ы:
    - [x] `enum ApplicationStatus { DRAFT SENT_TO_SUPPLY PAID PARTIALLY_DELIVERED FULLY_DELIVERED }`
    - [x] `enum InvoiceStatus { NEW SELECTED_FOR_PAYMENT PAID }`
    - [x] `enum DeliveryStatus { NOT_DELIVERED PARTIALLY DELIVERED }`
- [x] Прогнать миграцию `prisma migrate dev` и сгенерировать Prisma Client.
- [x] Создать `PrismaService` (singleton) и подключить shutdown hooks.

## 2) Архитектура Nest: модули, общие штуки

- [x] Создать папки и модули по доменам:
  - [x] `src/modules/applications`
  - [x] `src/modules/invoices`
  - [x] `src/modules/materials`
  - [x] `src/common` (pipes/filters/interceptors/utils)
  - [ ] `src/config` (конфиги, если нужно)
  - [x] `src/prisma` (`prisma.service.ts`, middleware/хуки)
- [x] Включить глобально `ValidationPipe` (whitelist + transform).
- [x] Настроить CORS (для будущего фронта) и статическую раздачу `/uploads`.
- [x] Добавить глобальный фильтр ошибок (единый формат ответа) — опционально, но удобно.

## 3) Хранение и раздача файлов (`/uploads`)

- [x] Создать папку `uploads/` (в корне проекта) и убедиться, что она создаётся автоматически при старте, если отсутствует.
- [x] Подключить `ServeStaticModule` (или `app.useStaticAssets`) так, чтобы:
  - [x] файлы из `uploads/` раздавались по `GET /uploads/<filename>`
  - [x] пути в БД хранились как относительные (например `uploads/<filename>` или просто имя файла — выбрать один стандарт и следовать ему везде)
- [x] Подключить `multer` через `FileInterceptor` в контроллерах:
  - [x] Word для заявки (например поле формы `wordFile`)
  - [x] PDF для счёта (например поле формы `pdfFile`)
- [x] Ограничить типы/размеры:
  - [x] Word: `doc`, `docx`
  - [x] PDF: `pdf`
  - [x] Максимальный размер (например 20MB) — параметризовать
- [x] Реализовать удаление/замену файла:
  - [x] при обновлении заявки/счёта с новым файлом — удалить старый файл с диска (best-effort)

## 4) Контракты API (DTO + zod на фронте позже, но тут делаем DTO)

Общий принцип: контроллеры тонкие, вся логика — в сервисах.

- [x] `ApplicationsController`:
  - [x] `GET /applications` — список заявок:
    - [x] сортировка по `createdAt desc`
    - [x] фильтры: `applicationNumber` (contains, case-insensitive), `status`
    - [x] пагинация `page/limit`
  - [x] `POST /applications` — создать заявку:
    - [x] статус всегда `DRAFT` (игнорировать переданный статус при создании)
    - [x] `createdAt` auto now
  - [x] `GET /applications/:id` — детали заявки + include invoices/materials
  - [x] `PATCH /applications/:id` — редактирование:
    - [x] `applicationNumber?`, `status?`, `comment?`, загрузка Word
    - [x] запретить ручной перевод в `PAID/FULLY_DELIVERED/PARTIALLY_DELIVERED` (разрешены только `DRAFT/SENT_TO_SUPPLY`)
- [x] `InvoicesController`:
  - [x] `POST /invoices` — создать счёт (status=NEW по умолчанию)
  - [x] `GET /applications/:id/invoices` — список счетов заявки
  - [x] `PATCH /invoices/:id/select-for-payment` — статус → `SELECTED_FOR_PAYMENT`
  - [x] `PATCH /invoices/:id/mark-paid` — статус → `PAID`, `paidAt=now`
  - [x] `PATCH /invoices/:id` — редактирование supplier/amount
- [x] `MaterialsController`:
  - [x] `POST /materials` — добавить материал (deliveredQuantity=0 по умолчанию, если не передан)
  - [x] `GET /applications/:id/materials` — список материалов заявки
  - [x] `PATCH /materials/:id` — обновить `deliveredQuantity`
  - [x] `GET /materials` — глобальный поиск материалов:
    - [x] фильтры: `name` contains, `applicationNumber` contains
    - [x] include `application.applicationNumber` (для отображения)

## 5) Бизнес-логика автопереходов (строго в API)

Здесь важнее всего: **автоматически пересчитывать статусы** при изменениях счетов/материалов.

### 5.1. Правило по счетам → статус заявки

- [x] При смене статуса счета на `PAID`:
  - [x] если заявка **не** в `FULLY_DELIVERED`, то заявка становится `PAID`
  - [x] если заявка уже `FULLY_DELIVERED` — не трогать
- [x] Реализовать в `InvoicesService` после успешного апдейта инвойса:
  - [x] транзакция Prisma: обновить invoice → затем обновить application (если нужно)

### 5.2. Правило по материалам → статус материала и заявки

- [x] Статус `Material.deliveryStatus` вычисляется автоматически из `orderedQuantity` и `deliveredQuantity`:
  - [x] `deliveredQuantity >= orderedQuantity` → `DELIVERED`
  - [x] `deliveredQuantity > 0` → `PARTIALLY`
  - [x] иначе `NOT_DELIVERED`
- [x] `Material.deliveredAt`:
  - [x] если стало `DELIVERED` → `deliveredAt=now` (или если не было)
  - [x] если откатили назад (например deliveredQuantity уменьшили) → очищать `deliveredAt`
- [x] После любого изменения материала (создание или PATCH deliveredQuantity):
  - [x] если у заявки **нет материалов** → статус заявки не менять
  - [x] если **все** материалы `DELIVERED` → заявка `FULLY_DELIVERED`
  - [x] иначе (есть хотя бы один `PARTIALLY` или `NOT_DELIVERED`) → заявка `PARTIALLY_DELIVERED`
- [x] Реализовать в `MaterialsService`:
  - [x] транзакция: update/create material (с вычислением) → read aggregate по материалам заявки → update application.status

### 5.3. Где держать “авто-логику”

- [x] Выбрать подход:
  - [x] Вариант A (рекомендуется): **сервисный слой** (explicit в `InvoicesService`/`MaterialsService`, в транзакциях).
  - [ ] Вариант B: Prisma middleware/extension для перехвата `material.update/create` и `invoice.update` (аккуратно, чтобы не словить рекурсию).
- [x] Зафиксировать один подход и применить во всех местах (включая batch-операции, если появятся).

## 6) Валидация входных данных (DTO)

- [x] Подключить `class-validator`/`class-transformer` (если не стоят).
- [ ] DTO для каждого endpoint’а:
  - [x] CreateApplicationDto (applicationNumber?, comment?)
  - [x] UpdateApplicationDto (applicationNumber?, status?, comment?)
  - [x] CreateInvoiceDto (applicationId, supplier, amount)
  - [x] SelectInvoiceForPaymentDto (если нужны поля — вероятно нет)
  - [x] MarkInvoicePaidDto (если нужны поля — вероятно нет)
  - [x] CreateMaterialDto (applicationId, name, orderedQuantity, deliveredQuantity?)
  - [x] UpdateMaterialDto (deliveredQuantity, возможно orderedQuantity/name — решение)
- [ ] Валидация:
  - [x] UUID форматы
  - [x] `orderedQuantity >= 1`
  - [x] `deliveredQuantity >= 0`
  - [x] `amount > 0` (Decimal)

## 7) Форматы данных и удобство для фронта (contract-friendly)

- [x] Денежные суммы:
  - [x] В API отдавать `amount` как строку (Prisma Decimal → string), фронт форматирует в `RUB`.
- [x] В выдаче заявок:
  - [x] включить агрегаты: `invoicesCount`, `materialsCount` (по необходимости)
  - [x] опционально: флаги `hasWordFile`, `hasPaidInvoice`
- [x] В выдаче по заявке:
  - [x] include invoices/materials, отсортировать (например по createdAt/id)

## 8) Набор эндпоинтов для скачивания файлов

- [x] Договориться об URL:
  - [x] либо прямые ссылки `GET /uploads/<file>` (статик)
  - [ ] либо проксировать через API `GET /files/:type/:id` (не обязательно сейчас)
- [x] Выбрать один вариант (скорее прямой статик) и использовать в полях `wordFile/pdfFile`.

## 9) Документация API (минимальная)

- [x] Подключить Swagger (`@nestjs/swagger`) и описать основные DTO/эндпоинты.
- [x] В `README` (или отдельном `API.md`) зафиксировать:
  - [x] переменные окружения
  - [x] как запустить миграции
  - [x] где лежат uploads и как доступны файлы

## 10) “Готово” критерии для backend (Definition of Done)

- [x] `POST /applications` создаёт заявку со статусом `DRAFT` (статус нельзя задать при создании).
- [x] `GET /applications`:
  - [x] сортировка `createdAt desc`
  - [x] фильтры `applicationNumber` (contains, case-insensitive) и `status`
  - [x] пагинация `page/limit`, ответ в формате `{ items, meta }`
- [x] `GET /applications/:id` возвращает заявку с `invoices[]` и `materials[]`.
- [x] `PATCH /applications/:id` обновляет `applicationNumber/status/comment` (валидируется глобальным `ValidationPipe`).

- [x] `POST /invoices` создаёт счёт со статусом `NEW`:
  - [x] `amount` валидируется как положительное число и в ответах отдаётся строкой
- [x] `PATCH /invoices/:id/select-for-payment` переводит счёт в `SELECTED_FOR_PAYMENT`.
- [x] `PATCH /invoices/:id/mark-paid`:
  - [x] выставляет `paidAt=now`, `status=PAID`
  - [x] переводит заявку в `PAID`, если заявка не `FULLY_DELIVERED` (транзакционно)
- [x] `PATCH /invoices/:id` редактирует `supplier/amount`.

- [x] `POST /materials`:
  - [x] создаёт материал (по умолчанию `deliveredQuantity=0`)
  - [x] автоматически рассчитывает `deliveryStatus` и `deliveredAt`
  - [x] пересчитывает статус заявки по материалам (транзакционно)
- [x] `PATCH /materials/:id`:
  - [x] обновляет `deliveredQuantity`
  - [x] пересчитывает `deliveryStatus`, `deliveredAt` и статус заявки по правилам
- [x] `GET /materials` поддерживает фильтры `name` и `applicationNumber`, возвращает `{ items, meta }`.

- [x] Загрузка файлов:
  - [x] `PATCH /applications/:id/word-file` принимает `multipart/form-data` поле `wordFile` (doc/docx), сохраняет файл в `uploads/`, удаляет старый best-effort
  - [x] `PATCH /invoices/:id/pdf-file` принимает `multipart/form-data` поле `pdfFile` (pdf), сохраняет файл в `uploads/`, удаляет старый best-effort
- [x] Раздача файлов:
  - [x] файлы доступны по `GET /uploads/<filename>`
  - [x] в ответах API `wordFile/pdfFile` отдаются как публичные URL вида `/uploads/<filename>` (или `null`)

- [x] Swagger доступен по `GET /api`.

