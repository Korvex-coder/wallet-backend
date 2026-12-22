import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MonthlyStatsModel } from './models/monthly-stats.model.js';

interface MonthlyAccumulator {
  month: string;
  currency: string;
  income: Prisma.Decimal;
  expense: Prisma.Decimal;
  count: number;
}

interface StatsAccount {
  id: number;
  currency: string;
}

type StatsTransaction = Prisma.TransactionGetPayload<{
  select: {
    accountFromId: true;
    accountToId: true;
    amount: true;
    status: true;
    createdAt: true;
  };
}>;

@Injectable()
export class MonthlyStatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMonthlyStats(userId: number): Promise<MonthlyStatsModel[]> {
    const accounts = await this.prisma.account.findMany({
      where: { userId },
      select: {
        id: true,
        currency: true,
      },
    });

    const accountIds = accounts.map((account) => account.id);

    const transactions = await this.prisma.transaction.findMany({
      where: {
        status: 'COMPLETED',
        OR: [
          { accountFromId: { in: accountIds } },
          { accountToId: { in: accountIds } },
        ],
      },
    });

    return this.calculateMonthlyStats(accounts, transactions);
  }

  calculateMonthlyStats(
    accounts: readonly StatsAccount[],
    transactions: readonly StatsTransaction[],
  ): MonthlyStatsModel[] {
    const accountMap = new Map(
      accounts.map((account) => [account.id, account.currency]),
    );

    const stats = new Map<string, MonthlyAccumulator>();

    for (const transaction of transactions) {
      if (transaction.status !== 'COMPLETED') {
        continue;
      }

      const fromCurrency = accountMap.get(transaction.accountFromId ?? -1);

      const toCurrency = accountMap.get(transaction.accountToId ?? -1);

      if (fromCurrency && toCurrency) {
        continue;
      }

      const currency = toCurrency ?? fromCurrency;

      if (!currency) {
        continue;
      }

      const month = transaction.createdAt.toISOString().slice(0, 7);

      const key = `${month}:${currency}`;

      let entry = stats.get(key);

      if (!entry) {
        entry = {
          month,
          currency,
          income: new Prisma.Decimal(0),
          expense: new Prisma.Decimal(0),
          count: 0,
        };

        stats.set(key, entry);
      }

      if (toCurrency) {
        entry.income = entry.income.plus(transaction.amount);
      }

      if (fromCurrency) {
        entry.expense = entry.expense.plus(transaction.amount);
      }

      entry.count += 1;
    }

    return Array.from(stats.values())
      .sort(
        (a, b) =>
          a.month.localeCompare(b.month) ||
          a.currency.localeCompare(b.currency),
      )
      .map((entry) => ({
        month: entry.month,
        currency: entry.currency,
        income: entry.income.toFixed(2),
        expense: entry.expense.toFixed(2),
        count: entry.count,
      }));
  }
}
