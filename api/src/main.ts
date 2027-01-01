import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './configure-app.js';
import { loadEnvFiles } from './config/database-url.js';
import { envInt } from './config/env.js';

async function bootstrap() {
  loadEnvFiles();
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);
  const port = envInt('NEST_PORT', envInt('PORT', 3001));
  await app.listen(port);
}

await bootstrap();
