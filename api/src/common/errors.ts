import { HttpException, HttpStatus } from '@nestjs/common';
import type { ValidationError } from 'class-validator';

export function stringifyValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => stringifyValue(item));
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [
        key,
        stringifyValue(item),
      ]),
    );
  }
  return String(value);
}

export function normalizeErrors(data: unknown): Record<string, unknown> {
  if (data == null) {
    return {};
  }
  if (Array.isArray(data)) {
    return { non_field_errors: data.map((item) => String(item)) };
  }
  if (typeof data !== 'object') {
    return {
      non_field_errors: [
        typeof data === 'string' || typeof data === 'number'
          ? String(data)
          : JSON.stringify(data),
      ],
    };
  }

  const errors: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (key === 'detail') {
      errors[key] =
        typeof value === 'string' || typeof value === 'number'
          ? [String(value)]
          : stringifyValue(value);
    } else if (Array.isArray(value)) {
      errors[key] = value.map((item) =>
        item && typeof item === 'object' ? stringifyValue(item) : String(item),
      );
    } else if (value && typeof value === 'object') {
      errors[key] = stringifyValue(value);
    } else {
      errors[key] = [String(value)];
    }
  }
  return errors;
}

export function flattenValidationErrors(
  errors: ValidationError[],
  parent = '',
): Record<string, string[]> {
  const result: Record<string, string[]> = {};

  for (const error of errors) {
    const path = parent ? `${parent}.${error.property}` : error.property;
    if (error.constraints) {
      result[path] = Object.values(error.constraints);
    }
    if (error.children?.length) {
      Object.assign(result, flattenValidationErrors(error.children, path));
    }
  }

  return result;
}

export function messageForStatus(
  statusCode: number,
  errors: Record<string, unknown>,
): string {
  if (statusCode === HttpStatus.BAD_REQUEST) {
    return 'Validation failed.';
  }
  if (statusCode === HttpStatus.UNAUTHORIZED) {
    return firstDetail(
      errors,
      'Authentication credentials were not provided or are invalid.',
    );
  }
  if (statusCode === HttpStatus.FORBIDDEN) {
    return firstDetail(
      errors,
      'You do not have permission to perform this action.',
    );
  }
  if (statusCode === HttpStatus.NOT_FOUND) {
    return 'The requested resource was not found.';
  }
  if (statusCode === HttpStatus.CONFLICT) {
    return firstDetail(
      errors,
      'The request conflicts with the current state of the resource.',
    );
  }
  return 'Request failed.';
}

export function firstDetail(
  errors: Record<string, unknown>,
  fallback: string,
): string {
  const detail = errors.detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return String(detail[0]);
  }
  return fallback;
}

export class ConflictError extends HttpException {
  constructor(
    message = 'The request conflicts with the current state of the resource.',
  ) {
    super({ detail: message }, HttpStatus.CONFLICT);
  }
}

export class ReferencedRecordError extends HttpException {
  constructor() {
    super(
      {
        message:
          'The request conflicts with the current state of the resource.',
        errors: {
          non_field_errors: [
            'This record is referenced by other records and cannot be deleted.',
          ],
        },
      },
      HttpStatus.CONFLICT,
    );
  }
}
