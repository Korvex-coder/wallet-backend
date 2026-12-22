import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface AccountBalance {
  balance: Prisma.Decimal;
  reserved: Prisma.Decimal;
  available: Prisma.Decimal;
}

export type LedgerTransaction = Prisma.TransactionGetPayload<{
  include: {
    children: {
      select: {
        status: true;
      };
    };
  };
}>;

@Injectable()
export class LedgerService {
  constructor(private readonly prisma: PrismaService) {}

  async getAccountBalance(accountId: number): Promise<AccountBalance> {
    const transactions = await this.prisma.transaction.findMany({
      where: {
        OR: [{ accountFromId: accountId }, { accountToId: accountId }],
      },
      include: {
        children: {
          select: {
            status: true,
          },
        },
      },
    });

    return this.calculateBalance(accountId, transactions);
  }

  calculateBalance(
    accountId: number,
    transactions: readonly LedgerTransaction[],
  ): AccountBalance {
    let balance = new Prisma.Decimal(0);
    let reserved = new Prisma.Decimal(0);

    for (const transaction of transactions) {
      if (transaction.status === 'COMPLETED') {
        if (transaction.accountToId === accountId) {
          balance = balance.plus(transaction.amount);
        }

        if (transaction.accountFromId === accountId) {
          balance = balance.minus(transaction.amount);
        }
      }

      if (
        transaction.status === 'HELD' &&
        transaction.accountFromId === accountId
      ) {
        const isClosed = transaction.children.some(
          (child) => child.status === 'COMPLETED' || child.status === 'FAILED',
        );

        if (!isClosed) {
          reserved = reserved.plus(transaction.amount);
        }
      }
    }

    return {
      balance,
      reserved,
      available: balance.minus(reserved),
    };
  }
}
