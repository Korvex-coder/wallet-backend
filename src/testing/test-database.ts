import 'dotenv/config';
import { PrismaService } from '../prisma/prisma.service.js';

export async function createTestPrisma(): Promise<PrismaService> {
  const connectionString = process.env.TEST_DATABASE_URL;

  if (!connectionString) {
    throw new Error('TEST_DATABASE_URL must be configured');
  }

  const url = new URL(connectionString);

  if (
    !['postgresql:', 'postgres:'].includes(url.protocol) ||
    url.pathname !== '/wallet_test'
  ) {
    throw new Error('Tests may only use the wallet_test database');
  }

  process.env.DATABASE_URL = connectionString;

  const prisma = new PrismaService();

  try {
    const result = await prisma.$queryRaw<
      { database: string }[]
    >`SELECT current_database() AS database`;

    if (result[0]?.database !== 'wallet_test') {
      throw new Error('Unsafe database connection');
    }

    return prisma;
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}
