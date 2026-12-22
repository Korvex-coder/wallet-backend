import { Args, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UserModel } from './models/user.model.js';
import { TransactionModel } from './models/transaction.model.js';
import { WalletService } from './wallet.service.js';
import { WalletMutationService } from './wallet-mutation.service.js';

@Resolver(() => UserModel)
export class WalletResolver {
  constructor(
    private readonly walletService: WalletService,
    private readonly walletMutationService: WalletMutationService,
  ) {}

  @Query(() => UserModel, {
    name: 'user',
    nullable: true,
  })
  async user(
    @Args('name', { type: () => String }) name: string,
  ): Promise<UserModel | null> {
    return this.walletService.getUserByName(name);
  }

  @Mutation(() => TransactionModel)
  async deposit(
    @Args('accountId', { type: () => Int }) accountId: number,
    @Args('amount', { type: () => String }) amount: string,
  ): Promise<TransactionModel> {
    return this.walletMutationService.deposit(accountId, amount);
  }

  @Mutation(() => TransactionModel)
  async withdrawal(
    @Args('accountId', { type: () => Int }) accountId: number,
    @Args('amount', { type: () => String }) amount: string,
  ): Promise<TransactionModel> {
    return this.walletMutationService.withdrawal(accountId, amount);
  }

  @Mutation(() => TransactionModel)
  async transfer(
    @Args('fromAccountId', { type: () => Int }) fromAccountId: number,
    @Args('toAccountId', { type: () => Int }) toAccountId: number,
    @Args('amount', { type: () => String }) amount: string,
  ): Promise<TransactionModel> {
    return this.walletMutationService.transfer(
      fromAccountId,
      toAccountId,
      amount,
    );
  }
}
