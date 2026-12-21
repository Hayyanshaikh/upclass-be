import 'dotenv/config';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import type { Prisma } from '../generated/prisma/client.ts';
import { PrismaClient } from '../generated/prisma/client.ts';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  // Prisma's interactive transactions default to a 5s timeout, which is too
  // tight for multi-step seeding on slow/serverless databases.
  private static readonly transactionOptions = {
    maxWait: 30_000,
    timeout: 30_000,
  };

  constructor() {
    // Supabase session-mode pooler caps total clients (pool_size 15); keep the
    // pg pool small so parallel queries + CLI connections stay under that cap.
    const adapter = new PrismaPg({
      connectionString: process.env.DATABASE_URL!,
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    });

    super({ adapter });
  }

  runInTransaction<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.$transaction(fn, PrismaService.transactionOptions);
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
