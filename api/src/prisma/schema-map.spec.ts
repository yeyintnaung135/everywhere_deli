import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const schema = readFileSync(
  resolve(import.meta.dirname, '../../prisma/schema.prisma'),
  'utf8',
);

const DOMAIN_TABLES = [
  'roles',
  'users',
  'refresh_tokens',
  'customers',
  'shops',
  'products',
  'orders',
  'order_items',
  'payments',
  'deliveries',
  'delivery_payments',
  'return_requests',
  'return_items',
  'refunds',
];

const DJANGO_TABLES = [
  'auth_group',
  'auth_user',
  'django_migrations',
  'django_session',
  'token_blacklist_outstandingtoken',
  'users_groups',
  'users_user_permissions',
];

describe('Prisma schema mapping', () => {
  it('maps every domain table and refresh_tokens', () => {
    for (const table of DOMAIN_TABLES) {
      expect(schema).toContain(`@@map("${table}")`);
    }
  });

  it('does not map leftover Django tables', () => {
    for (const table of DJANGO_TABLES) {
      expect(schema).not.toContain(`@@map("${table}")`);
      expect(schema).not.toContain(`model ${table} `);
    }
  });
});
