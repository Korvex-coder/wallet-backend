import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LedgerService } from './ledger.service.js';
import type { LedgerTransaction } from './ledger.service.js';
import { MonthlyStatsService } from './monthly-stats.service.js';
import { UserModel } from './models/user.model.js';

@Injectable()
export class WalletService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly monthlyStats: MonthlyStatsService,
  ) {}

  async getUserByName(name: string): Promise<UserModel | null> {
    const snapshot = await this.prisma.$transaction(
      async (tx) => {
        const user = await tx.user.findFirst({
          where: { name },
          orderBy: { id: 'asc' },
          include: {
            accounts: {
              orderBy: { id: 'asc' },
            },
          },
        });

        if (!user) {
          return null;
        }

        const accountIds = user.accounts.map((account) => account.id);

        const transactions =
          accountIds.length === 0
            ? []
            : await tx.transaction.findMany({
                where: {
                  OR: [
                    { accountFromId: { in: accountIds } },
                    { accountToId: { in: accountIds } },
                  ],
                },
                include: {
                  children: {
                    select: {
                      status: true,
                    },
                  },
                },
                orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
              });

        return { user, transactions };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      },
    );

    if (!snapshot) {
      return null;
    }

    const { user, transactions } = snapshot;

    const transactionsByAccount = new Map<number, LedgerTransaction[]>();

    for (const account of user.accounts) {
      transactionsByAccount.set(account.id, []);
    }

    for (const transaction of transactions) {
      if (transaction.accountFromId !== null) {
        transactionsByAccount.get(transaction.accountFromId)?.push(transaction);
      }

      if (
        transaction.accountToId !== null &&
        transaction.accountToId !== transaction.accountFromId
      ) {
        transactionsByAccount.get(transaction.accountToId)?.push(transaction);
      }
    }

    const accounts = user.accounts.map((account) => {
      const accountTransactions = transactionsByAccount.get(account.id) ?? [];

      const balance = this.ledger.calculateBalance(
        account.id,
        accountTransactions,
      );

      return {
        id: account.id,
        currency: account.currency,
        balance: balance.balance.toFixed(2),
        available: balance.available.toFixed(2),
        transactions: accountTransactions.map((transaction) => ({
          id: transaction.id,
          amount: transaction.amount.toFixed(2),
          createdAt: transaction.createdAt,
          status: transaction.status,
        })),
      };
    });

    return {
      id: user.id,
      name: user.name,
      accounts,
      monthlyStats: this.monthlyStats.calculateMonthlyStats(
        user.accounts,
        transactions,
      ),
    };
  }
}
