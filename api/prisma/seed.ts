import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../src/generated/prisma/client.js';
import {
  ensureDatabaseUrl,
  mysqlPoolConfig,
} from '../src/config/database-url.js';

export const DEFAULT_ROLES = [
  {
    name: 'superuser',
    description: 'Legacy superuser role retained for historical rows.',
  },
  {
    name: 'admin',
    description: 'Can create Admin, Manager, Staff, and Delivery Staff users.',
  },
  {
    name: 'manager',
    description: 'Can create Staff and Delivery Staff users.',
  },
  {
    name: 'staff',
    description: 'Can operate assigned business workflows.',
  },
  {
    name: 'delivery_staff',
    description: 'Can operate delivery workflows.',
  },
] as const;

export async function seedDefaultRoles(
  prisma: PrismaClient,
): Promise<void> {
  const now = new Date();
  for (const role of DEFAULT_ROLES) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: {},
      create: {
        name: role.name,
        description: role.description,
        createdAt: now,
        updatedAt: now,
      },
    });
  }
}

async function main(): Promise<void> {
  ensureDatabaseUrl();
  const prisma = new PrismaClient({
    adapter: new PrismaMariaDb(mysqlPoolConfig()),
  });

  try {
    await seedDefaultRoles(prisma);
    const roles = await prisma.role.findMany({
      orderBy: { id: 'asc' },
      select: { name: true },
    });
    console.log(
      `Seeded default roles: ${roles.map((role) => role.name).join(', ')}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectRun = process.argv[1]?.includes('seed');
if (isDirectRun) {
  await main();
}
