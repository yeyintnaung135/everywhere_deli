import { Prisma } from '../generated/prisma/client.js';
import { fieldError } from './plain-text.js';

const ZERO = new Prisma.Decimal('0.00');

export function money(value: unknown): Prisma.Decimal {
  if (value instanceof Prisma.Decimal) {
    return value.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  }
  if (value == null || value === '') {
    return ZERO;
  }
  if (typeof value !== 'string' && typeof value !== 'number') {
    return ZERO;
  }
  try {
    return new Prisma.Decimal(String(value)).toDecimalPlaces(
      2,
      Prisma.Decimal.ROUND_HALF_UP,
    );
  } catch {
    return ZERO;
  }
}

export function moneyString(value: unknown): string {
  return money(value).toFixed(2);
}

export function addMoney(left: unknown, right: unknown): Prisma.Decimal {
  return money(left).plus(money(right)).toDecimalPlaces(2);
}

export function subMoney(left: unknown, right: unknown): Prisma.Decimal {
  return money(left).minus(money(right)).toDecimalPlaces(2);
}

export function mulMoney(left: unknown, right: unknown): Prisma.Decimal {
  return money(left).times(money(right)).toDecimalPlaces(2);
}

export function moneyLte(left: unknown, right: unknown): boolean {
  return money(left).lte(money(right));
}

export function moneyLt(left: unknown, right: unknown): boolean {
  return money(left).lt(money(right));
}

export function moneyGt(left: unknown, right: unknown): boolean {
  return money(left).gt(money(right));
}

export function moneyGte(left: unknown, right: unknown): boolean {
  return money(left).gte(money(right));
}

export function parseMoneyField(
  value: unknown,
  field: string,
  options: { required?: boolean; allowNegative?: boolean } = {},
): string {
  if (value == null || value === '') {
    if (options.required) {
      fieldError(field, 'A valid number is required.');
    }
    return '0.00';
  }
  const text =
    value instanceof Prisma.Decimal
      ? value.toFixed(2)
      : typeof value === 'string' || typeof value === 'number'
        ? String(value).trim()
        : '';
  if (!/^-?\d+(\.\d+)?$/.test(text)) {
    fieldError(field, 'A valid number is required.');
  }
  const unsigned = text.replace(/^-/, '');
  const [, fraction = ''] = unsigned.split('.');
  if (fraction.length > 2) {
    fieldError(field, 'Ensure that there are no more than 2 decimal places.');
  }
  const amount = money(text);
  if (!options.allowNegative && amount.lt(0)) {
    fieldError(field, 'Ensure this value is greater than or equal to 0.');
  }
  return amount.toFixed(2);
}

export const ZERO_MONEY = ZERO;
