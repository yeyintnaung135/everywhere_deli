import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/configure-app.js';
import { loadEnvFiles } from './../src/config/database-url.js';
import { PrismaService } from './../src/prisma/prisma.service.js';

describe('Prisma schema (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    loadEnvFiles();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app as NestExpressApplication);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('reads existing domain tables through Prisma', async () => {
    const [roles, users, orders] = await Promise.all([
      prisma.role.count(),
      prisma.user.count(),
      prisma.order.count(),
    ]);

    expect(roles).toBeGreaterThanOrEqual(5);
    expect(users).toBeGreaterThanOrEqual(0);
    expect(orders).toBeGreaterThanOrEqual(0);
  });

  it('exposes the refresh_tokens table for Nest auth', async () => {
    await expect(prisma.refreshToken.count()).resolves.toBeGreaterThanOrEqual(0);
  });
});
