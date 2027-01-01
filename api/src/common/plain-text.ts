import { BadRequestException } from '@nestjs/common';

// Intentional: reject C0 controls and DEL in stored names.
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/; // eslint-disable-line no-control-regex
const HTML_TAG_RE = /<\/?[^>]+>/g;

export function cleanPlainText(
  value: unknown,
  options: { maxLength: number; required?: boolean; field: string },
): string {
  const text = (typeof value === 'string' ? value : '')
    .trim()
    .replace(HTML_TAG_RE, '')
    .trim();

  if (!text) {
    if (options.required) {
      throw new BadRequestException({
        message: 'Validation failed.',
        errors: { [options.field]: ['This field may not be blank.'] },
      });
    }
    return '';
  }

  if (text.includes('<') || text.includes('>')) {
    throw new BadRequestException({
      message: 'Validation failed.',
      errors: { [options.field]: ['HTML markup is not allowed.'] },
    });
  }

  if (CONTROL_CHARS_RE.test(text)) {
    throw new BadRequestException({
      message: 'Validation failed.',
      errors: { [options.field]: ['Control characters are not allowed.'] },
    });
  }

  if (text.length > options.maxLength) {
    throw new BadRequestException({
      message: 'Validation failed.',
      errors: {
        [options.field]: [
          `Ensure this field has no more than ${options.maxLength} characters.`,
        ],
      },
    });
  }

  return text;
}
