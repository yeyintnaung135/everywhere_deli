# EverywhereDeli NestJS API

Drop-in replacement API for the Next.js frontend. Django in `back/` remains available during the switch.

## Local setup

From the repo root, start MySQL, then:

```bash
cd api
npm install
npm run start:dev
```

The API listens on `http://127.0.0.1:3001`. Environment variables are loaded from the repo-root `.env`. `DATABASE_URL` is optional; Nest builds it from `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_HOST`, `MYSQL_PORT`, and `MYSQL_DATABASE`.

- REST prefix: `/api/v1/`
- Swagger UI: `http://127.0.0.1:3001/api/v1/docs/`
- OpenAPI schema: `http://127.0.0.1:3001/api/v1/schema/`
- ReDoc: `http://127.0.0.1:3001/api/v1/redoc/`

Prisma maps the existing MySQL schema. Django stays the schema owner; do not run Prisma migrations against domain tables.

```bash
npx prisma db pull
npx prisma generate
```
