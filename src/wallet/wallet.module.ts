import { Module } from '@nestjs/common';
import { LedgerService } from './ledger.service.js';
import { MonthlyStatsService } from './monthly-stats.service.js';
import { WalletService } from './wallet.service.js';
import { WalletResolver } from './wallet.resolver.js';

@Module({
  providers: [
    LedgerService,
    MonthlyStatsService,
    WalletService,
    WalletResolver,
  ],
  exports: [LedgerService, WalletService],
})
export class WalletModule {}
