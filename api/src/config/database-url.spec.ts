import {
  resolveDatabaseUrl,
  resolveShadowDatabaseUrl,
} from './database-url.js';

describe('resolveDatabaseUrl', () => {
  it('prefers DATABASE_URL when it is set', () => {
    expect(
      resolveDatabaseUrl({
        DATABASE_URL: 'mysql://custom:secret@db:3307/app',
        MYSQL_USER: 'deli',
      }),
    ).toBe('mysql://custom:secret@db:3307/app');
  });

  it('builds a MySQL URL from the existing MYSQL_* variables', () => {
    expect(
      resolveDatabaseUrl({
        MYSQL_USER: 'deli',
        MYSQL_PASSWORD: 'p@ss',
        MYSQL_HOST: '127.0.0.1',
        MYSQL_PORT: '3306',
        MYSQL_DATABASE: 'everywheredeli',
      }),
    ).toBe('mysql://deli:p%40ss@127.0.0.1:3306/everywheredeli');
  });

  it('derives a shadow database URL from the primary MySQL URL', () => {
    expect(
      resolveShadowDatabaseUrl({
        MYSQL_USER: 'deli',
        MYSQL_PASSWORD: 'deli',
        MYSQL_HOST: '127.0.0.1',
        MYSQL_PORT: '3306',
        MYSQL_DATABASE: 'everywheredeli',
      }),
    ).toBe('mysql://deli:deli@127.0.0.1:3306/everywheredeli_shadow');
  });
});
