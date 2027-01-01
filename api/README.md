# EverywhereDeli NestJS API

Drop-in replacement API for the Next.js frontend. Django in `back/` remains available during the switch.

## Local setup

From the repo root, start MySQL, then:

```bash
cd api
npm install
npm run prisma:adopt
npm run start:dev
```

The API listens on `http://127.0.0.1:3001`. Environment variables are loaded from the repo-root `.env`. `DATABASE_URL` is optional; Nest builds it from `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_HOST`, `MYSQL_PORT`, and `MYSQL_DATABASE`.

- REST prefix: `/api/v1/`
- Swagger UI: `http://127.0.0.1:3001/api/v1/docs/`
- OpenAPI schema: `http://127.0.0.1:3001/api/v1/schema/`
- ReDoc: `http://127.0.0.1:3001/api/v1/redoc/`

Prisma owns the domain schema (`roles`, `users`, `customers`, `shops`, `products`, `orders`, `order_items`, `payments`, `deliveries`, `delivery_payments`, `return_requests`, `return_items`, `refunds`, `refresh_tokens`). Leftover Django tables stay unmapped.

`npm run prisma:adopt` baselines an existing Django database, applies pending Prisma migrations, and seeds default roles if they are missing. Empty databases get the full domain schema from those migrations.

```bash
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
```
