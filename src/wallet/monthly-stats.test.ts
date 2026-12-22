import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTestPrisma } from '../testing/test-database.js';
import { MonthlyStatsService } from './monthly-stats.service.js';

await test('Monthly statistics integration tests', async (t) => {
  const prisma = await createTestPrisma();
  const stats = new MonthlyStatsService(prisma);

  try {
    await t.test('Alice monthly statistics', async () => {
      const result = await stats.getMonthlyStats(1);

      assert.deepEqual(result, [
        {
          month: '2025-12',
          currency: 'USD',
          income: '2500.10',
          expense: '0.00',
          count: 1,
        },
        {
          month: '2026-01',
          currency: 'USD',
          income: '2550.40',
          expense: '265.66',
          count: 7,
        },
        {
          month: '2026-02',
          currency: 'EUR',
          income: '1012.00',
          expense: '59.97',
          count: 4,
        },
        {
          month: '2026-02',
          currency: 'USD',
          income: '226.77',
          expense: '1212.33',
          count: 10,
        },
        {
          month: '2026-03',
          currency: 'EUR',
          income: '20.69',
          expense: '0.10',
          count: 3,
        },
        {
          month: '2026-03',
          currency: 'USD',
          income: '2500.10',
          expense: '64.50',
          count: 2,
        },
        {
          month: '2026-12',
          currency: 'USD',
          income: '0.00',
          expense: '9.97',
          count: 1,
        },
      ]);
    });

    await t.test('Bob monthly statistics', async () => {
      const result = await stats.getMonthlyStats(2);

      assert.deepEqual(result, [
        {
          month: '2026-01',
          currency: 'USD',
          income: '1800.00',
          expense: '250.00',
          count: 2,
        },
        {
          month: '2026-02',
          currency: 'EUR',
          income: '460.00',
          expense: '0.00',
          count: 1,
        },
        {
          month: '2026-02',
          currency: 'USD',
          income: '125.00',
          expense: '575.25',
          count: 3,
        },
        {
          month: '2026-03',
          currency: 'EUR',
          income: '0.10',
          expense: '0.70',
          count: 2,
        },
        {
          month: '2026-03',
          currency: 'USD',
          income: '10.00',
          expense: '489.18',
          count: 6,
        },
        {
          month: '2026-04',
          currency: 'USD',
          income: '400.00',
          expense: '400.00',
          count: 2,
        },
      ]);
    });

    await t.test('Charlie monthly statistics', async () => {
      const result = await stats.getMonthlyStats(3);

      assert.deepEqual(result, [
        {
          month: '2026-01',
          currency: 'USD',
          income: '1250.00',
          expense: '77.77',
          count: 3,
        },
        {
          month: '2026-02',
          currency: 'USD',
          income: '0.00',
          expense: '245.00',
          count: 2,
        },
        {
          month: '2026-03',
          currency: 'USD',
          income: '120.00',
          expense: '0.00',
          count: 1,
        },
      ]);
    });

    await t.test('User without accounts has empty statistics', async () => {
      const result = await stats.getMonthlyStats(6);

      assert.deepEqual(result, []);
    });
  } finally {
    await prisma.$disconnect();
  }
});
