import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { flattenValidationErrors } from './errors.js';

export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    transform: true,
    transformOptions: { enableImplicitConversion: true },
    exceptionFactory: (errors) =>
      new BadRequestException({
        message: 'Validation failed.',
        errors: flattenValidationErrors(errors),
      }),
  });
}
