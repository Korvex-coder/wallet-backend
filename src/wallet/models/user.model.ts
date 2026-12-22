import { Field, Int, ObjectType } from '@nestjs/graphql';
import { AccountModel } from './account.model.js';
import { MonthlyStatsModel } from './monthly-stats.model.js';

@ObjectType('User')
export class UserModel {
  @Field(() => Int)
  id!: number;

  @Field(() => String)
  name!: string;

  @Field(() => [AccountModel])
  accounts!: AccountModel[];

  @Field(() => [MonthlyStatsModel])
  monthlyStats!: MonthlyStatsModel[];
}
