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

- [ ] Создать папку `uploads/` (в корне проекта) и убедиться, что она создаётся автоматически при старте, если отсутствует.
- [ ] Подключить `ServeStaticModule` (или `app.useStaticAssets`) так, чтобы:
  - [ ] файлы из `uploads/` раздавались по `GET /uploads/<filename>`
  - [ ] пути в БД хранились как относительные (например `uploads/<filename>` или просто имя файла — выбрать один стандарт и следовать ему везде)
- [ ] Подключить `multer` через `FileInterceptor` в контроллерах:
  - [ ] Word для заявки (например поле формы `wordFile`)
  - [ ] PDF для счёта (например поле формы `pdfFile`)
- [ ] Ограничить типы/размеры:
  - [ ] Word: `doc`, `docx`
  - [ ] PDF: `pdf`
  - [ ] Максимальный размер (например 20MB) — параметризовать
- [ ] Реализовать удаление/замену файла:
  - [ ] при обновлении заявки/счёта с новым файлом — удалить старый файл с диска (best-effort)

## 4) Контракты API (DTO + zod на фронте позже, но тут делаем DTO)

Общий принцип: контроллеры тонкие, вся логика — в сервисах.

- [ ] `ApplicationsController`:
  - [ ] `GET /applications` — список заявок:
    - [ ] сортировка по `createdAt desc`
    - [ ] фильтры: `applicationNumber` (contains, case-insensitive), `status`
    - [ ] пагинация (минимум `page/limit`, либо cursor) — рекомендовано
  - [ ] `POST /applications` — создать заявку:
    - [ ] статус всегда `DRAFT` (игнорировать переданный статус при создании)
    - [ ] `createdAt` auto now
  - [ ] `GET /applications/:id` — детали заявки + include invoices/materials (или отдельными ручками)
  - [ ] `PATCH /applications/:id` — редактирование:
    - [ ] `applicationNumber?`, `status?`, `comment?`, загрузка Word
    - [ ] запретить ручной перевод в `PAID/FULLY_DELIVERED/PARTIALLY_DELIVERED`? (решение: либо разрешить только `DRAFT/SENT_TO_SUPPLY`, а остальное — авто; либо разрешить всё, но авто-логика может “перебить”. Зафиксировать поведение и реализовать consistently.)
- [ ] `InvoicesController`:
  - [ ] `POST /invoices` — создать счёт (status=NEW по умолчанию)
  - [ ] `GET /applications/:id/invoices` — список счетов заявки (если нужно отдельно)
  - [ ] `PATCH /invoices/:id/select-for-payment` — статус → `SELECTED_FOR_PAYMENT`
  - [ ] `PATCH /invoices/:id/mark-paid` — статус → `PAID`, `paidAt=now`
  - [ ] `PATCH /invoices/:id` — редактирование supplier/amount/pdf? (опционально)
- [ ] `MaterialsController`:
  - [ ] `POST /materials` — добавить материал (deliveredQuantity=0 по умолчанию)
  - [ ] `GET /applications/:id/materials` — список материалов заявки (если нужно отдельно)
  - [ ] `PATCH /materials/:id` — обновить `deliveredQuantity` (и только его, либо ещё `orderedQuantity`/`name` — решение)
  - [ ] `GET /materials` — глобальный поиск материалов:
    - [ ] фильтры: `name` contains, `applicationNumber` contains
    - [ ] include `application.applicationNumber` (для отображения)

## 5) Бизнес-логика автопереходов (строго в API)

Здесь важнее всего: **автоматически пересчитывать статусы** при изменениях счетов/материалов.

### 5.1. Правило по счетам → статус заявки

- [ ] При смене статуса счета на `PAID`:
  - [ ] если заявка **не** в `FULLY_DELIVERED`, то заявка становится `PAID`
  - [ ] если заявка уже `FULLY_DELIVERED` — не трогать
- [ ] Реализовать в `InvoicesService` после успешного апдейта инвойса:
  - [ ] транзакция Prisma: обновить invoice → затем обновить application (если нужно)

### 5.2. Правило по материалам → статус материала и заявки

- [ ] Статус `Material.deliveryStatus` вычисляется автоматически из `orderedQuantity` и `deliveredQuantity`:
  - [ ] `deliveredQuantity >= orderedQuantity` → `DELIVERED`
  - [ ] `deliveredQuantity > 0` → `PARTIALLY`
  - [ ] иначе `NOT_DELIVERED`
- [ ] `Material.deliveredAt`:
  - [ ] если стало `DELIVERED` → `deliveredAt=now` (или если не было)
  - [ ] если откатили назад (например deliveredQuantity уменьшили) → либо очищать `deliveredAt`, либо оставлять как “последний раз доставлено”. Выбрать и зафиксировать.
- [ ] После любого изменения материала (создание или PATCH deliveredQuantity):
  - [ ] если у заявки **нет материалов** → статус заявки не менять
  - [ ] если **все** материалы `DELIVERED` → заявка `FULLY_DELIVERED`
  - [ ] иначе (есть хотя бы один `PARTIALLY` или `NOT_DELIVERED`) → заявка `PARTIALLY_DELIVERED`
- [ ] Реализовать в `MaterialsService`:
  - [ ] транзакция: update/create material (с вычислением) → read aggregate по материалам заявки → update application.status

### 5.3. Где держать “авто-логику”

- [ ] Выбрать подход:
  - [ ] Вариант A (рекомендуется): **сервисный слой** (explicit в `InvoicesService`/`MaterialsService`, в транзакциях).
  - [ ] Вариант B: Prisma middleware/extension для перехвата `material.update/create` и `invoice.update` (аккуратно, чтобы не словить рекурсию).
- [ ] Зафиксировать один подход и применить во всех местах (включая batch-операции, если появятся).

## 6) Валидация входных данных (DTO)

- [ ] Подключить `class-validator`/`class-transformer` (если не стоят).
- [ ] DTO для каждого endpoint’а:
  - [ ] CreateApplicationDto (applicationNumber?, comment?)
  - [ ] UpdateApplicationDto (applicationNumber?, status?, comment?)
  - [ ] CreateInvoiceDto (applicationId, supplier, amount)
  - [ ] SelectInvoiceForPaymentDto (если нужны поля — вероятно нет)
  - [ ] MarkInvoicePaidDto (если нужны поля — вероятно нет)
  - [ ] CreateMaterialDto (applicationId, name, orderedQuantity, deliveredQuantity?)
  - [ ] UpdateMaterialDto (deliveredQuantity, возможно orderedQuantity/name — решение)
- [ ] Валидация:
  - [ ] UUID форматы
  - [ ] `orderedQuantity >= 1`
  - [ ] `deliveredQuantity >= 0`
  - [ ] `amount > 0` (Decimal)

## 7) Форматы данных и удобство для фронта (contract-friendly)

- [ ] Денежные суммы:
  - [ ] В API отдавать `amount` как строку (Prisma Decimal → string), фронт форматирует в `RUB`.
- [ ] В выдаче заявок:
  - [ ] включить агрегаты: `invoicesCount`, `materialsCount` (по необходимости)
  - [ ] опционально: флаги `hasWordFile`, `hasPaidInvoice`
- [ ] В выдаче по заявке:
  - [ ] include invoices/materials, отсортировать (например по createdAt/id)

## 8) Набор эндпоинтов для скачивания файлов

- [ ] Договориться об URL:
  - [ ] либо прямые ссылки `GET /uploads/<file>` (статик)
  - [ ] либо проксировать через API `GET /files/:type/:id` (не обязательно сейчас)
- [ ] Выбрать один вариант (скорее прямой статик) и использовать в полях `wordFile/pdfFile`.

## 9) Документация API (минимальная)

- [ ] Подключить Swagger (`@nestjs/swagger`) и описать основные DTO/эндпоинты.
- [ ] В `README` (или отдельном `API.md`) зафиксировать:
  - [ ] переменные окружения
  - [ ] как запустить миграции
  - [ ] где лежат uploads и как доступны файлы

## 10) “Готово” критерии для backend (Definition of Done)

- [ ] `POST /applications` создаёт заявку со статусом `DRAFT`.
- [ ] Список заявок отдаётся с сортировкой `createdAt desc`, фильтры работают.
- [ ] `POST /invoices` создаёт NEW, загрузка PDF сохраняет файл в `uploads/`.
- [ ] `mark-paid` для счета выставляет `paidAt` и переводит заявку в `PAID`, если она не `FULLY_DELIVERED`.
- [ ] `POST/PATCH /materials` пересчитывает `deliveryStatus` материала и статус заявки по правилам.
- [ ] Файлы Word/PDF доступны по URL из ответа API (через статическую раздачу `/uploads`).

