import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/configure-app.js';
import { loadEnvFiles } from './../src/config/database-url.js';

describe('Nest scaffold (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    loadEnvFiles();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app as NestExpressApplication);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves a health check under /api/v1 with a trailing slash', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health/')
      .expect(200);

    expect(response.body).toEqual({
      success: true,
      data: { status: 'ok' },
    });
  });

  it('returns the Django error envelope for unknown routes', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/does-not-exist/')
      .expect(404);

    expect(response.body).toEqual({
      success: false,
      data: {},
      errors: { detail: [expect.any(String)] },
      message: 'The requested resource was not found.',
    });
  });

  it('allows the Next.js origin through CORS', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health/')
      .set('Origin', 'http://localhost:3000')
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBe(
      'http://localhost:3000',
    );
  });

  it('serves the OpenAPI schema at /api/v1/schema/', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/schema/')
      .expect(200);

    expect(String(response.body.openapi)).toMatch(/^3/);
    expect(response.body.info.title).toBe('EverywhereDeli API');
    expect(response.body.info.version).toBe('v1');
    expect(response.body.components.securitySchemes.BearerAuth).toMatchObject({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
    });
  });

  it('serves Swagger UI at /api/v1/docs/', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/docs/')
      .expect(200);

    expect(response.text.toLowerCase()).toContain('swagger');
  });

  it('serves ReDoc at /api/v1/redoc/', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/redoc/')
      .expect(200);

    expect(response.text.toLowerCase()).toContain('redoc');
  });
});
