import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { EnvelopeInterceptor } from './common/envelope.interceptor.js';
import { HttpExceptionFilter } from './common/http-exception.filter.js';
import { ensureMediaRoot } from './common/media.js';
import { createValidationPipe } from './common/validation.js';
import { DEFAULT_CORS_ORIGINS, envBool, envList } from './config/env.js';
import { setupDocs } from './docs/setup-docs.js';

export function configureApp(app: NestExpressApplication): void {
  app.use(stripTrailingSlash);
  app.useStaticAssets(ensureMediaRoot(), { prefix: '/media/' });
  app.setGlobalPrefix('api/v1');
  app.enableCors({
    origin: envList('CORS_ALLOWED_ORIGINS', DEFAULT_CORS_ORIGINS),
    credentials: envBool('CORS_ALLOW_CREDENTIALS', false),
  });
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalInterceptors(new EnvelopeInterceptor());
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();
  setupDocs(app);
}

function stripTrailingSlash(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const [path, query] = req.url.split('?');
  if (path.length > 1 && path.endsWith('/')) {
    req.url = `${path.slice(0, -1)}${query ? `?${query}` : ''}`;
  }
  next();
}
