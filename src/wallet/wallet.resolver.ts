import { Args, Query, Resolver } from '@nestjs/graphql';
import { UserModel } from './models/user.model.js';
import { WalletService } from './wallet.service.js';

@Resolver(() => UserModel)
export class WalletResolver {
  constructor(private readonly walletService: WalletService) {}

  @Query(() => UserModel, {
    name: 'user',
    nullable: true,
  })
  async user(
    @Args('name', { type: () => String }) name: string,
  ): Promise<UserModel | null> {
    return this.walletService.getUserByName(name);
  }
}
