import { Prisma } from '../generated/prisma/client.js';
import { parseMoneyField } from './money.js';

describe('parseMoneyField', () => {
  it('accepts decimal strings and Prisma decimals', () => {
    expect(parseMoneyField('12.50', 'amount')).toBe('12.50');
    expect(parseMoneyField(new Prisma.Decimal('8.00'), 'delivery_fee')).toBe(
      '8.00',
    );
  });
});
