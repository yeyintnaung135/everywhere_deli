import {
  cleanCode,
  cleanPhone,
  cleanPlainText,
  cleanSearch,
  parseBool,
} from './plain-text.js';

describe('plain-text cleaners', () => {
  it('strips tags and rejects leftover markup', () => {
    expect(
      cleanPlainText('  Aung Aung  ', {
        field: 'name',
        maxLength: 150,
        required: true,
      }),
    ).toBe('Aung Aung');
    expect(() =>
      cleanPlainText('Hello < world', {
        field: 'name',
        maxLength: 150,
        required: true,
      }),
    ).toThrow();
  });

  it('allows newlines in notes when requested', () => {
    expect(
      cleanPlainText('Line 1\nLine 2', {
        field: 'note',
        maxLength: 2000,
        allowNewlines: true,
      }),
    ).toBe('Line 1\nLine 2');
  });

  it('accepts phone punctuation and rejects letters', () => {
    expect(
      cleanPhone('+95 9-111 (111)', { field: 'phone', required: true }),
    ).toBe('+95 9-111 (111)');
    expect(() => cleanPhone('abc', { field: 'phone' })).toThrow();
  });

  it('normalizes SKU codes', () => {
    expect(
      cleanCode(' PRD-001 ', { field: 'sku', maxLength: 100, required: true }),
    ).toBe('PRD-001');
    expect(() =>
      cleanCode('PRD 001', { field: 'sku', maxLength: 100, required: true }),
    ).toThrow();
  });

  it('caps search length and parses booleans', () => {
    expect(cleanSearch('  Aung ')).toBe('Aung');
    expect(() => cleanSearch('x'.repeat(101))).toThrow();
    expect(parseBool('false')).toBe(false);
    expect(parseBool('true')).toBe(true);
    expect(parseBool('maybe')).toBeNull();
  });
});
