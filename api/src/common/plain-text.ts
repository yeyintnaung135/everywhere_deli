import { BadRequestException } from '@nestjs/common';

// Intentional: reject C0 controls and DEL in stored names.
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/; // eslint-disable-line no-control-regex
// Same set excluding LF/CR so multi-line notes can keep line breaks.
const CONTROL_CHARS_ALLOW_NEWLINES_RE =
  /[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f]/; // eslint-disable-line no-control-regex
const HTML_TAG_RE = /<\/?[^>]+>/g;
const PHONE_RE = /^[0-9+\-() ]+$/;
const CODE_RE = /^[A-Za-z0-9\-_./]+$/;

export function asText(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }
  if (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint'
  ) {
    return String(value);
  }
  return '';
}

export function validationFailed(
  errors: Record<string, string[]>,
): never {
  throw new BadRequestException({
    message: 'Validation failed.',
    errors,
  });
}

export function fieldError(field: string, message: string): never {
  validationFailed({ [field]: [message] });
}

export function cleanPlainText(
  value: unknown,
  options: {
    maxLength: number;
    required?: boolean;
    field: string;
    allowNewlines?: boolean;
  },
): string {
  const text = (typeof value === 'string' ? value : asText(value))
    .trim()
    .replace(HTML_TAG_RE, '')
    .trim();

  if (!text) {
    if (options.required) {
      fieldError(options.field, 'This field may not be blank.');
    }
    return '';
  }

  if (text.includes('<') || text.includes('>')) {
    fieldError(options.field, 'HTML markup is not allowed.');
  }

  const controlChars = options.allowNewlines
    ? CONTROL_CHARS_ALLOW_NEWLINES_RE
    : CONTROL_CHARS_RE;
  if (controlChars.test(text)) {
    fieldError(options.field, 'Control characters are not allowed.');
  }

  if (text.length > options.maxLength) {
    fieldError(
      options.field,
      `Ensure this field has no more than ${options.maxLength} characters.`,
    );
  }

  return text;
}

export function cleanPhone(
  value: unknown,
  options: { maxLength?: number; required?: boolean; field: string },
): string {
  const maxLength = options.maxLength ?? 30;
  const required = options.required ?? true;
  const phone = asText(value).trim();

  if (!phone) {
    if (required) {
      fieldError(options.field, 'This field may not be blank.');
    }
    return '';
  }

  if (phone.length > maxLength) {
    fieldError(
      options.field,
      `Ensure this field has no more than ${maxLength} characters.`,
    );
  }

  if (!PHONE_RE.test(phone)) {
    fieldError(
      options.field,
      'Enter a valid phone number using digits and + - ( ) spaces only.',
    );
  }

  return phone;
}

export function cleanCode(
  value: unknown,
  options: { maxLength: number; required?: boolean; field: string },
): string {
  const code = asText(value).trim();

  if (!code) {
    if (options.required) {
      fieldError(options.field, 'This field may not be blank.');
    }
    return '';
  }

  if (code.length > options.maxLength) {
    fieldError(
      options.field,
      `Ensure this field has no more than ${options.maxLength} characters.`,
    );
  }

  if (!CODE_RE.test(code)) {
    fieldError(
      options.field,
      'Use only letters, numbers, and - _ . / characters.',
    );
  }

  return code;
}

export function cleanSearch(value: unknown, maxLength = 100): string {
  const search = asText(value).trim();
  if (search.length > maxLength) {
    fieldError(
      'search',
      `Ensure this field has no more than ${maxLength} characters.`,
    );
  }
  return search;
}

export function parseBool(value: unknown): boolean | null {
  if (value == null || value === '') {
    return null;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  const normalized = asText(value).trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) {
    return true;
  }
  if (['0', 'false', 'no', 'off'].includes(normalized)) {
    return false;
  }
  return null;
}

export function containsFilter(
  value: unknown,
): { contains: string } | undefined {
  const text = asText(value).trim();
  return text ? { contains: text } : undefined;
}
