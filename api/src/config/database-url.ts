import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';

const here = import.meta.dirname;

export function loadEnvFiles(): void {
  loadEnv({ path: resolve(here, '../../../.env') });
  loadEnv({ path: resolve(here, '../../.env') });
}

export function resolveDatabaseUrl(
  env: NodeJS.ProcessEnv = process.env,
): string {
  if (env.DATABASE_URL?.trim()) {
    return env.DATABASE_URL.trim();
  }

  const user = encodeURIComponent(env.MYSQL_USER ?? 'deli');
  const password = encodeURIComponent(env.MYSQL_PASSWORD ?? 'deli');
  const host = env.MYSQL_HOST ?? '127.0.0.1';
  const port = env.MYSQL_PORT ?? '3306';
  const database = env.MYSQL_DATABASE ?? 'everywheredeli';

  return `mysql://${user}:${password}@${host}:${port}/${database}`;
}

export function resolveShadowDatabaseUrl(
  env: NodeJS.ProcessEnv = process.env,
): string {
  if (env.SHADOW_DATABASE_URL?.trim()) {
    return env.SHADOW_DATABASE_URL.trim();
  }

  const parsed = new URL(resolveDatabaseUrl(env));
  const database = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
  parsed.pathname = `/${database}_shadow`;
  return parsed.toString();
}

export function ensureDatabaseUrl(): string {
  loadEnvFiles();
  const url = resolveDatabaseUrl();
  process.env.DATABASE_URL = url;
  process.env.SHADOW_DATABASE_URL = resolveShadowDatabaseUrl();
  return url;
}

export type MysqlPoolConfig = {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  allowPublicKeyRetrieval: boolean;
  connectTimeout: number;
  connectionLimit: number;
};

export function mysqlPoolConfig(
  env: NodeJS.ProcessEnv = process.env,
): MysqlPoolConfig {
  const parsed = new URL(resolveDatabaseUrl(env));
  const allowPublicKeyRetrieval = ['1', 'true', 'yes', 'on'].includes(
    (env.MYSQL_ALLOW_PUBLIC_KEY_RETRIEVAL ?? 'true').trim().toLowerCase(),
  );

  return {
    host: parsed.hostname,
    port: Number(parsed.port || '3306'),
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: decodeURIComponent(parsed.pathname.replace(/^\//, '')),
    // MySQL 8.4 caching_sha2_password needs public-key retrieval on non-TLS local connections.
    allowPublicKeyRetrieval,
    connectTimeout: 5000,
    connectionLimit: 5,
  };
}
