import { defineConfig } from 'prisma/config';
import { ensureDatabaseUrl } from './src/config/database-url.ts';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: ensureDatabaseUrl(),
  },
});
