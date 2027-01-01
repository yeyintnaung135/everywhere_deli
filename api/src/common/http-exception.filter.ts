import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
  PayloadTooLargeException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import type { Request, Response } from 'express';
import { MulterError } from 'multer';
import { errorEnvelope, isRecord } from './envelope.js';
import { messageForStatus, normalizeErrors } from './errors.js';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      this.handlePrismaError(exception, response);
      return;
    }

    const request = host.switchToHttp().getRequest<Request>();
    if (isParcelPhotoTooLarge(exception, request.path)) {
      response.status(HttpStatus.BAD_REQUEST).json(
        errorEnvelope('Validation failed.', {
          parcel_photo: ['Parcel photo must be 5MB or smaller.'],
        }),
      );
      return;
    }

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const payload = exception.getResponse();
      const errors = this.errorsFromHttpException(payload);
      const message = this.messageFromHttpException(
        exception,
        statusCode,
        payload,
        errors,
      );
      response.status(statusCode).json(errorEnvelope(message, errors));
      return;
    }

    this.logger.error('Unhandled API exception', exception);
    response
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .json(errorEnvelope('An unexpected error occurred.'));
  }

  private handlePrismaError(
    exception: Prisma.PrismaClientKnownRequestError,
    response: Response,
  ): void {
    if (exception.code === 'P2025') {
      response
        .status(HttpStatus.NOT_FOUND)
        .json(
          errorEnvelope('The requested resource was not found.', {
            detail: ['Not found.'],
          }),
        );
      return;
    }

    if (exception.code === 'P2002' || exception.code === 'P2003') {
      this.logger.warn('Database integrity error on API request');
      response.status(HttpStatus.CONFLICT).json(
        errorEnvelope(
          'The request conflicts with the current state of the resource.',
          {
            non_field_errors: ['The request conflicts with existing data.'],
          },
        ),
      );
      return;
    }

    this.logger.error('Unhandled Prisma error', exception);
    response
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .json(errorEnvelope('An unexpected error occurred.'));
  }

  private errorsFromHttpException(payload: string | object): Record<string, unknown> {
    if (typeof payload === 'string') {
      return { detail: [payload] };
    }
    if (!isRecord(payload)) {
      return {};
    }
    if (isRecord(payload.errors)) {
      return payload.errors;
    }
    if (Array.isArray(payload.message)) {
      return { non_field_errors: payload.message.map((item) => String(item)) };
    }
    if (typeof payload.message === 'string') {
      return { detail: [payload.message] };
    }
    return normalizeErrors(payload);
  }

  private messageFromHttpException(
    exception: HttpException,
    statusCode: number,
    payload: string | object,
    errors: Record<string, unknown>,
  ): string {
    if (statusCode === HttpStatus.BAD_REQUEST) {
      return 'Validation failed.';
    }
    if (statusCode === HttpStatus.NOT_FOUND) {
      return 'The requested resource was not found.';
    }
    if (isRecord(payload) && typeof payload.message === 'string') {
      return payload.message;
    }
    if (typeof payload === 'string') {
      return payload;
    }
    return messageForStatus(statusCode, errors) || exception.message;
  }
}

function isParcelPhotoTooLarge(exception: unknown, path: string): boolean {
  if (!path.includes('parcel-photo')) {
    return false;
  }
  if (exception instanceof PayloadTooLargeException) {
    return true;
  }
  return (
    exception instanceof MulterError && exception.code === 'LIMIT_FILE_SIZE'
  );
}
