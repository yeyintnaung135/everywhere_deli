import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import type { Request } from 'express';
import { Observable, map } from 'rxjs';
import {
  isPaginatedPayload,
  isSuccessEnvelope,
  successEnvelope,
} from './envelope.js';

const SKIP_PREFIXES = [
  '/api/v1/docs',
  '/api/v1/schema',
  '/api/v1/redoc',
  '/media',
];

@Injectable()
export class EnvelopeInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();
    if (shouldSkipEnvelope(request.path)) {
      return next.handle();
    }

    return next.handle().pipe(
      map((body) => {
        if (body instanceof StreamableFile || Buffer.isBuffer(body)) {
          return body;
        }
        if (isSuccessEnvelope(body)) {
          return body;
        }
        if (isPaginatedPayload(body)) {
          return successEnvelope(body.data, {
            meta: body.meta,
            message: body.message,
          });
        }
        return successEnvelope(body ?? {});
      }),
    );
  }
}

function shouldSkipEnvelope(path: string): boolean {
  const normalized = path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
  return SKIP_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`) || normalized.startsWith(`${prefix}-`),
  );
}
