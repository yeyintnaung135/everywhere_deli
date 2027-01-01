import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { resolve } from 'node:path';
import { DocsController } from './docs/docs.controller.js';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        resolve(import.meta.dirname, '../../.env'),
        resolve(import.meta.dirname, '../.env'),
      ],
    }),
    PrismaModule,
    HealthModule,
  ],
  controllers: [DocsController],
})
export class AppModule {}
