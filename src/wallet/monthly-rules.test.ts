import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Prisma } from '../generated/prisma/client.js';
import { createTestPrisma } from '../testing/test-database.js';
import { MonthlyStatsService } from './monthly-stats.service.js';

await test('Monthly statistics business rules', async () => {
  const prisma = await createTestPrisma();
  const stats = new MonthlyStatsService(prisma);

  try {
    const accounts = [
      { id: 1, currency: 'USD' },
      { id: 2, currency: 'USD' },
      { id: 3, currency: 'EUR' },
    ];

    function transaction(
      from: number | null,
      to: number | null,
      amount: string,
      status: 'COMPLETED' | 'HELD' | 'FAILED',
      date: string,
    ) {
      return {
        accountFromId: from,
        accountToId: to,
        amount: new Prisma.Decimal(amount),
        status,
        createdAt: new Date(date),
      };
    }

    const transactions = [
      transaction(null, 1, '1000.00', 'COMPLETED', '2026-01-05T10:00:00Z'),
      transaction(1, null, '200.00', 'COMPLETED', '2026-01-06T10:00:00Z'),
      transaction(1, 2, '300.00', 'COMPLETED', '2026-01-07T10:00:00Z'),
      transaction(1, null, '100.00', 'HELD', '2026-01-08T10:00:00Z'),
      transaction(1, null, '500.00', 'FAILED', '2026-01-09T10:00:00Z'),
      transaction(null, 1, '50.00', 'COMPLETED', '2026-01-10T10:00:00Z'),
      transaction(null, 3, '700.00', 'COMPLETED', '2026-01-11T10:00:00Z'),
      transaction(3, null, '100.00', 'COMPLETED', '2026-01-12T10:00:00Z'),
      transaction(null, 1, '25.00', 'COMPLETED', '2026-01-31T23:30:00-05:00'),
    ];

    const result = stats.calculateMonthlyStats(accounts, transactions);

    assert.deepEqual(result, [
      {
        month: '2026-01',
        currency: 'EUR',
        income: '700.00',
        expense: '100.00',
        count: 2,
      },
      {
        month: '2026-01',
        currency: 'USD',
        income: '1050.00',
        expense: '200.00',
        count: 3,
      },
      {
        month: '2026-02',
        currency: 'USD',
        income: '25.00',
        expense: '0.00',
        count: 1,
      },
    ]);
  } finally {
    await prisma.$disconnect();
  }
});
