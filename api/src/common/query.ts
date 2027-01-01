import { asText, fieldError } from './plain-text.js';

export function parseOptionalInt(
  value: unknown,
  field: string,
): number | undefined {
  if (value == null || value === '') {
    return undefined;
  }
  const text = asText(value).trim();
  if (!/^\d+$/.test(text)) {
    fieldError(field, 'A valid integer is required.');
  }
  return Number(text);
}

export function parseChoice<T extends string>(
  value: unknown,
  field: string,
  choices: readonly T[],
  invalidMessage: string,
): T | undefined {
  if (value == null || value === '') {
    return undefined;
  }
  const text = asText(value).trim().toLowerCase();
  if (!choices.includes(text as T)) {
    fieldError(field, invalidMessage);
  }
  return text as T;
}
