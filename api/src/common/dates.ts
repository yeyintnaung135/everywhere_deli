import { asText, fieldError } from './plain-text.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function serializeDateOnly(value: Date | null | undefined): string | null {
  if (!value) {
    return null;
  }
  return value.toISOString().slice(0, 10);
}

export function serializeDateTime(
  value: Date | null | undefined,
): string | null {
  if (!value) {
    return null;
  }
  return value.toISOString();
}

export function parseDateOnly(
  value: unknown,
  field: string,
  options: { required?: boolean } = {},
): Date | null {
  if (value == null || value === '') {
    if (options.required) {
      fieldError(field, 'This field may not be null.');
    }
    return null;
  }
  const text = asText(value).trim();
  if (!DATE_RE.test(text)) {
    fieldError(field, 'Date has wrong format. Use one of these formats instead: YYYY-MM-DD.');
  }
  const parsed = new Date(`${text}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== text) {
    fieldError(field, 'Date has wrong format. Use one of these formats instead: YYYY-MM-DD.');
  }
  return parsed;
}

export function parseOptionalDateParam(
  value: unknown,
  field: string,
): Date | null {
  if (value == null || value === '') {
    return null;
  }
  return parseDateOnly(value, field);
}

export function startOfUtcDay(value: Date): Date {
  return new Date(`${value.toISOString().slice(0, 10)}T00:00:00.000Z`);
}

export function startOfNextUtcDay(value: Date): Date {
  const start = startOfUtcDay(value);
  start.setUTCDate(start.getUTCDate() + 1);
  return start;
}

export function parseDateTime(
  value: unknown,
  field: string,
): Date | null {
  if (value == null || value === '') {
    return null;
  }
  const parsed = new Date(asText(value));
  if (Number.isNaN(parsed.getTime())) {
    fieldError(
      field,
      'Datetime has wrong format. Use one of these formats instead: YYYY-MM-DDThh:mm[:ss[.uuuuuu]][+HH:MM|-HH:MM|Z].',
    );
  }
  return parsed;
}
