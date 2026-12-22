import 'dotenv/config';
import assert from 'node:assert/strict';
import { createTestPrisma } from '../testing/test-database.js';
import { LedgerService } from './ledger.service.js';

async function main(): Promise<void> {
  const prisma = await createTestPrisma();
  const ledger = new LedgerService(prisma);

  const expected = [
    { id: 101, balance: '5723.68', reserved: '300.00', available: '5423.68' },
    { id: 102, balance: '501.23', reserved: '200.00', available: '301.23' },
    { id: 103, balance: '972.62', reserved: '0.00', available: '972.62' },
    { id: 104, balance: '0.00', reserved: '0.00', available: '0.00' },
    { id: 201, balance: '620.57', reserved: '60.00', available: '560.57' },
    { id: 202, balance: '309.40', reserved: '0.00', available: '309.40' },
    { id: 203, balance: '150.00', reserved: '33.33', available: '116.67' },
    { id: 301, balance: '1047.23', reserved: '0.00', available: '1047.23' },
    { id: 302, balance: '0.00', reserved: '0.00', available: '0.00' },
  ];

  try {
    for (const account of expected) {
      const actual = await ledger.getAccountBalance(account.id);

      assert.equal(
        actual.balance.toFixed(2),
        account.balance,
        `Account ${account.id}: incorrect balance`,
      );

      assert.equal(
        actual.reserved.toFixed(2),
        account.reserved,
        `Account ${account.id}: incorrect reserved amount`,
      );

      assert.equal(
        actual.available.toFixed(2),
        account.available,
        `Account ${account.id}: incorrect available amount`,
      );

      console.log(`PASS: Account ${account.id}`);
    }

    console.log(`SUCCESS: All ${expected.length} accounts passed.`);
  } finally {
    await prisma.$disconnect();
  }
}

await main();
