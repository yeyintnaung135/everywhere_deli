import { defineConfig } from 'prisma/config';
import {
  ensureDatabaseUrl,
  resolveShadowDatabaseUrl,
} from './src/config/database-url.ts';

ensureDatabaseUrl();

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: ensureDatabaseUrl(),
    shadowDatabaseUrl: resolveShadowDatabaseUrl(),
  },
});
