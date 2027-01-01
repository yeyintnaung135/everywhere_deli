import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../src/generated/prisma/client.js';
import {
  ensureDatabaseUrl,
  mysqlPoolConfig,
} from '../src/config/database-url.js';

const BASELINE_MIGRATION = '20270102100000_init_domain';
const prismaCli = resolve(import.meta.dirname, '../node_modules/prisma/build/index.js');

function runPrisma(args: string[]): void {
  const result = spawnSync(process.execPath, [prismaCli, ...args], {
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

async function tableExists(
  prisma: PrismaClient,
  tableName: string,
): Promise<boolean> {
  const rows = await prisma.$queryRaw<Array<{ total: bigint | number }>>`
    SELECT COUNT(*) AS total
    FROM information_schema.tables
    WHERE table_schema = DATABASE()
      AND table_name = ${tableName}
  `;
  return Number(rows[0]?.total ?? 0) > 0;
}

async function migrationApplied(
  prisma: PrismaClient,
  migrationName: string,
): Promise<boolean> {
  if (!(await tableExists(prisma, '_prisma_migrations'))) {
    return false;
  }

  const rows = await prisma.$queryRaw<Array<{ total: bigint | number }>>`
    SELECT COUNT(*) AS total
    FROM _prisma_migrations
    WHERE migration_name = ${migrationName}
      AND finished_at IS NOT NULL
      AND rolled_back_at IS NULL
  `;
  return Number(rows[0]?.total ?? 0) > 0;
}

async function main(): Promise<void> {
  ensureDatabaseUrl();
  const prisma = new PrismaClient({
    adapter: new PrismaMariaDb(mysqlPoolConfig()),
  });

  try {
    const hasDomainSchema = await tableExists(prisma, 'roles');
    const baselineApplied = await migrationApplied(prisma, BASELINE_MIGRATION);

    if (hasDomainSchema && !baselineApplied) {
      console.log(
        `Existing domain tables found; marking ${BASELINE_MIGRATION} as applied.`,
      );
      runPrisma(['migrate', 'resolve', '--applied', BASELINE_MIGRATION]);
    }
  } finally {
    await prisma.$disconnect();
  }

  runPrisma(['migrate', 'deploy']);
  runPrisma(['db', 'seed']);
}

await main();
