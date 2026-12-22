import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LedgerService } from './ledger.service.js';
import { TransactionModel } from './models/transaction.model.js';

interface LockedAccount {
  id: number;
  currency: string;
}

@Injectable()
export class WalletMutationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
  ) {}

  async deposit(accountId: number, amount: string): Promise<TransactionModel> {
    return this.execute(null, accountId, amount);
  }

  async withdrawal(
    accountId: number,
    amount: string,
  ): Promise<TransactionModel> {
    return this.execute(accountId, null, amount);
  }

  async transfer(
    fromAccountId: number,
    toAccountId: number,
    amount: string,
  ): Promise<TransactionModel> {
    return this.execute(fromAccountId, toAccountId, amount);
  }

  private validateAmount(value: string): Prisma.Decimal {
    if (!/^\d{1,17}(\.\d{1,2})?$/.test(value)) {
      throw new BadRequestException(
        'Amount must have at most 17 integer digits and 2 decimal places',
      );
    }

    const amount = new Prisma.Decimal(value);

    if (!amount.isFinite() || amount.lte(0)) {
      throw new BadRequestException('Amount must be greater than zero');
    }

    return amount;
  }

  private validateAccountId(accountId: number): void {
    if (
      !Number.isInteger(accountId) ||
      accountId <= 0 ||
      accountId > 2147483647
    ) {
      throw new BadRequestException('Invalid account ID');
    }
  }

  private async lockAccount(
    tx: Prisma.TransactionClient,
    accountId: number,
  ): Promise<LockedAccount> {
    const accounts = await tx.$queryRaw<LockedAccount[]>`
      SELECT id, currency
      FROM accounts
      WHERE id = ${accountId}
      FOR UPDATE
    `;

    const account = accounts[0];

    if (!account) {
      throw new NotFoundException(`Account ${accountId} not found`);
    }

    return account;
  }

  private async execute(
    fromAccountId: number | null,
    toAccountId: number | null,
    rawAmount: string,
  ): Promise<TransactionModel> {
    const amount = this.validateAmount(rawAmount);

    if (fromAccountId === null && toAccountId === null) {
      throw new BadRequestException('At least one account is required');
    }

    if (fromAccountId !== null) {
      this.validateAccountId(fromAccountId);
    }

    if (toAccountId !== null) {
      this.validateAccountId(toAccountId);
    }

    if (fromAccountId !== null && fromAccountId === toAccountId) {
      throw new BadRequestException('Cannot transfer to the same account');
    }

    return this.prisma.$transaction(
      async (tx) => {
        const accountIds = [fromAccountId, toAccountId]
          .filter((id): id is number => id !== null)
          .sort((a, b) => a - b);

        const accounts = new Map<number, LockedAccount>();

        for (const accountId of accountIds) {
          const account = await this.lockAccount(tx, accountId);

          accounts.set(accountId, account);
        }

        if (fromAccountId !== null && toAccountId !== null) {
          const from = accounts.get(fromAccountId);
          const to = accounts.get(toAccountId);

          if (!from || !to) {
            throw new NotFoundException('Transfer account not found');
          }

          if (from.currency !== to.currency) {
            throw new BadRequestException(
              'Cross-currency transfers are not supported',
            );
          }
        }

        if (fromAccountId !== null) {
          const transactions = await tx.transaction.findMany({
            where: {
              OR: [
                { accountFromId: fromAccountId },
                { accountToId: fromAccountId },
              ],
            },
            include: {
              children: {
                select: {
                  status: true,
                },
              },
            },
          });

          const balance = this.ledger.calculateBalance(
            fromAccountId,
            transactions,
          );

          if (balance.available.lt(amount)) {
            throw new ConflictException('Insufficient available funds');
          }
        }

        const transaction = await tx.transaction.create({
          data: {
            accountFromId: fromAccountId,
            accountToId: toAccountId,
            amount,
            status: 'COMPLETED',
            createdAt: new Date(),
          },
        });

        return {
          id: transaction.id,
          amount: transaction.amount.toFixed(2),
          createdAt: transaction.createdAt,
          status: transaction.status,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        maxWait: 5000,
        timeout: 10000,
      },
    );
  }
}
