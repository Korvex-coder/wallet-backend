import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { LedgerService } from './ledger.service.js';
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
    const user = await this.prisma.user.findFirst({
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

    const accounts = await Promise.all(
      user.accounts.map(async (account) => {
        const balance = await this.ledger.getAccountBalance(account.id);

        const transactions = await this.prisma.transaction.findMany({
          where: {
            OR: [{ accountFromId: account.id }, { accountToId: account.id }],
          },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        });

        return {
          id: account.id,
          currency: account.currency,
          balance: balance.balance.toFixed(2),
          available: balance.available.toFixed(2),
          transactions: transactions.map((transaction) => ({
            id: transaction.id,
            amount: transaction.amount.toFixed(2),
            createdAt: transaction.createdAt,
            status: transaction.status,
          })),
        };
      }),
    );

    return {
      id: user.id,
      name: user.name,
      accounts,
      monthlyStats: await this.monthlyStats.getMonthlyStats(user.id),
    };
  }
}
