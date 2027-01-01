import { NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { ReferencedRecordError } from './errors.js';
import { fieldError } from './plain-text.js';

export function parseResourceId(value: string, missingMessage: string): number {
  if (!/^\d+$/.test(value)) {
    throw new NotFoundException(missingMessage);
  }
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new NotFoundException(missingMessage);
  }
  return id;
}

export function serializeId(id: bigint | number): number {
  return Number(id);
}

export function serializeDate(value: Date): string {
  return value.toISOString();
}

export function serializeMoney(
  value: Prisma.Decimal | string | number,
): string {
  if (value instanceof Prisma.Decimal) {
    return value.toFixed(2);
  }
  return Number(value).toFixed(2);
}

export function isPrismaCode(error: unknown, code: string): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
  );
}

export function throwIfReferenced(error: unknown): never {
  if (isPrismaCode(error, 'P2003') || isPrismaCode(error, 'P2014')) {
    throw new ReferencedRecordError();
  }
  throw error;
}

export function parsePrice(value: unknown): string {
  if (value == null || value === '') {
    fieldError('price', 'Price must be greater than zero.');
  }
  const text =
    typeof value === 'string' || typeof value === 'number'
      ? String(value).trim()
      : '';
  if (!/^-?\d+(\.\d+)?$/.test(text)) {
    fieldError('price', 'A valid number is required.');
  }
  const amount = Number(text);
  if (!Number.isFinite(amount) || amount <= 0) {
    fieldError('price', 'Price must be greater than zero.');
  }
  const unsigned = text.replace(/^-/, '');
  const [whole, fraction = ''] = unsigned.split('.');
  if (fraction.length > 2) {
    fieldError('price', 'Ensure that there are no more than 2 decimal places.');
  }
  const digits = `${whole.replace(/^0+/, '')}${fraction}`.length || 1;
  if (digits > 12) {
    fieldError(
      'price',
      'Ensure that there are no more than 12 digits in total.',
    );
  }
  return amount.toFixed(2);
}
