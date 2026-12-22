import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createTestPrisma } from '../testing/test-database.js';
import { LedgerService } from './ledger.service.js';
import { WalletMutationService } from './wallet-mutation.service.js';

await test('Wallet mutation integration tests', async (t) => {
  const prisma = await createTestPrisma();
  const ledger = new LedgerService(prisma);
  const wallet = new WalletMutationService(prisma, ledger);

  let userId: number | undefined;
  const accountIds: number[] = [];

  try {
    const user = await prisma.user.create({
      data: {
        name: `IntegrationTest-${randomUUID()}`,
      },
    });

    userId = user.id;

    for (const currency of ['USD', 'USD', 'EUR']) {
      const account = await prisma.account.create({
        data: {
          userId: user.id,
          currency,
        },
      });

      accountIds.push(account.id);
    }

    const [first, second] = accountIds;

    await t.test('Deposit increases balance', async () => {
      const result = await wallet.deposit(first, '1000.00');

      assert.equal(result.status, 'COMPLETED');
      assert.equal(result.amount, '1000.00');

      const balance = await ledger.getAccountBalance(first);

      assert.equal(balance.balance.toFixed(2), '1000.00');
      assert.equal(balance.available.toFixed(2), '1000.00');
    });

    await t.test('Withdrawal decreases balance', async () => {
      const result = await wallet.withdrawal(first, '150.00');

      assert.equal(result.status, 'COMPLETED');
      assert.equal(result.amount, '150.00');

      const balance = await ledger.getAccountBalance(first);

      assert.equal(balance.balance.toFixed(2), '850.00');
      assert.equal(balance.available.toFixed(2), '850.00');
    });

    await t.test('Transfer preserves total balance', async () => {
      const result = await wallet.transfer(first, second, '250.00');

      assert.equal(result.status, 'COMPLETED');
      assert.equal(result.amount, '250.00');

      const source = await ledger.getAccountBalance(first);
      const target = await ledger.getAccountBalance(second);

      assert.equal(source.balance.toFixed(2), '600.00');
      assert.equal(target.balance.toFixed(2), '250.00');

      assert.equal(source.balance.plus(target.balance).toFixed(2), '850.00');
    });

    const invalidOperations = [
      {
        name: 'Reject negative amount',
        execute: () => wallet.deposit(first, '-100.00'),
        expected: /Amount must have at most 17 integer digits/,
      },
      {
        name: 'Reject zero amount',
        execute: () => wallet.deposit(first, '0.00'),
        expected: /Amount must be greater than zero/,
      },
      {
        name: 'Reject excessive decimal precision',
        execute: () => wallet.deposit(first, '1.005'),
        expected: /Amount must have at most 17 integer digits/,
      },
      {
        name: 'Reject invalid numeric value',
        execute: () => wallet.deposit(first, 'NaN'),
        expected: /Amount must have at most 17 integer digits/,
      },
      {
        name: 'Reject nonexistent account',
        execute: () => wallet.deposit(2147483647, '10.00'),
        expected: /Account 2147483647 not found/,
      },
      {
        name: 'Reject transfer to the same account',
        execute: () => wallet.transfer(first, first, '10.00'),
        expected: /Cannot transfer to the same account/,
      },
      {
        name: 'Reject invalid account ID',
        execute: () => wallet.deposit(-1, '10.00'),
        expected: /Invalid account ID/,
      },
      {
        name: 'Reject amount overflow',
        execute: () => wallet.deposit(first, '100000000000000000.00'),
        expected: /Amount must have at most 17 integer digits/,
      },
      {
        name: 'Reject insufficient funds',
        execute: () => wallet.withdrawal(first, '700.00'),
        expected: /Insufficient available funds/,
      },
      {
        name: 'Reject cross-currency transfer',
        execute: () => wallet.transfer(first, accountIds[2], '100.00'),
        expected: /Cross-currency transfers are not supported/,
      },
    ];

    for (const operation of invalidOperations) {
      await t.test(operation.name, async () => {
        await assert.rejects(operation.execute, operation.expected);
      });
    }

    await t.test('Rejected operations preserve balances', async () => {
      const source = await ledger.getAccountBalance(first);
      const target = await ledger.getAccountBalance(second);
      const foreign = await ledger.getAccountBalance(accountIds[2]);

      assert.equal(source.balance.toFixed(2), '600.00');
      assert.equal(source.available.toFixed(2), '600.00');
      assert.equal(target.balance.toFixed(2), '250.00');
      assert.equal(foreign.balance.toFixed(2), '0.00');
    });

    await t.test('Held funds cannot be spent', async (t) => {
      const hold = await prisma.transaction.create({
        data: {
          accountFromId: first,
          amount: '400.00',
          status: 'HELD',
          createdAt: new Date(),
        },
      });

      try {
        await t.test('Hold reduces available balance', async () => {
          const balance = await ledger.getAccountBalance(first);

          assert.equal(balance.balance.toFixed(2), '600.00');
          assert.equal(balance.reserved.toFixed(2), '400.00');
          assert.equal(balance.available.toFixed(2), '200.00');
        });

        await t.test('Reject withdrawal of held funds', async () => {
          await assert.rejects(
            () => wallet.withdrawal(first, '300.00'),
            /Insufficient available funds/,
          );
        });

        await t.test('Reject transfer of held funds', async () => {
          await assert.rejects(
            () => wallet.transfer(first, second, '300.00'),
            /Insufficient available funds/,
          );
        });

        await t.test('Rejected operations preserve held funds', async () => {
          const balance = await ledger.getAccountBalance(first);
          const target = await ledger.getAccountBalance(second);

          assert.equal(balance.balance.toFixed(2), '600.00');
          assert.equal(balance.reserved.toFixed(2), '400.00');
          assert.equal(balance.available.toFixed(2), '200.00');
          assert.equal(target.balance.toFixed(2), '250.00');
        });
      } finally {
        await prisma.transaction.delete({
          where: { id: hold.id },
        });
      }

      await t.test('Removing test hold restores availability', async () => {
        const balance = await ledger.getAccountBalance(first);

        assert.equal(balance.balance.toFixed(2), '600.00');
        assert.equal(balance.reserved.toFixed(2), '0.00');
        assert.equal(balance.available.toFixed(2), '600.00');
      });
    });

    await t.test('Concurrent withdrawals prevent overdraft', async () => {
      const secondPrisma = await createTestPrisma();

      const secondLedger = new LedgerService(secondPrisma);

      const secondWallet = new WalletMutationService(
        secondPrisma,
        secondLedger,
      );

      try {
        const results = await Promise.allSettled([
          wallet.withdrawal(first, '400.00'),
          secondWallet.withdrawal(first, '400.00'),
        ]);

        const successful = results.filter(
          (result) => result.status === 'fulfilled',
        );

        const rejected = results.filter(
          (result) => result.status === 'rejected',
        );

        assert.equal(successful.length, 1);
        assert.equal(rejected.length, 1);

        assert.match(
          String(rejected[0].reason),
          /Insufficient available funds/,
        );

        const balance = await ledger.getAccountBalance(first);

        assert.equal(balance.balance.toFixed(2), '200.00');
        assert.equal(balance.available.toFixed(2), '200.00');

        const count = await prisma.transaction.count({
          where: {
            OR: [
              { accountFromId: { in: accountIds } },
              { accountToId: { in: accountIds } },
            ],
          },
        });

        assert.equal(count, 4);
      } finally {
        await secondPrisma.$disconnect();
      }
    });

    await t.test('Concurrent opposite transfers preserve funds', async () => {
      const secondPrisma = await createTestPrisma();

      const secondLedger = new LedgerService(secondPrisma);

      const secondWallet = new WalletMutationService(
        secondPrisma,
        secondLedger,
      );

      try {
        const results = await Promise.allSettled([
          wallet.transfer(first, second, '40.00'),
          secondWallet.transfer(second, first, '100.00'),
        ]);

        assert.equal(results[0].status, 'fulfilled');
        assert.equal(results[1].status, 'fulfilled');

        const source = await ledger.getAccountBalance(first);
        const target = await ledger.getAccountBalance(second);

        assert.equal(source.balance.toFixed(2), '260.00');
        assert.equal(source.available.toFixed(2), '260.00');

        assert.equal(target.balance.toFixed(2), '190.00');
        assert.equal(target.available.toFixed(2), '190.00');

        assert.equal(source.balance.plus(target.balance).toFixed(2), '450.00');
      } finally {
        await secondPrisma.$disconnect();
      }
    });

    await t.test('Exactly six transactions were created', async () => {
      const count = await prisma.transaction.count({
        where: {
          OR: [
            { accountFromId: { in: accountIds } },
            { accountToId: { in: accountIds } },
          ],
        },
      });

      assert.equal(count, 6);
    });
  } finally {
    try {
      if (userId !== undefined) {
        await prisma.$transaction([
          prisma.transaction.deleteMany({
            where: {
              OR: [
                { accountFromId: { in: accountIds } },
                { accountToId: { in: accountIds } },
              ],
            },
          }),
          prisma.account.deleteMany({
            where: { userId },
          }),
          prisma.user.deleteMany({
            where: { id: userId },
          }),
        ]);
      }
    } finally {
      await prisma.$disconnect();
    }
  }
});
