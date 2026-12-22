import { Field, Int, ObjectType } from '@nestjs/graphql';
import { TransactionModel } from './transaction.model.js';

@ObjectType('Account')
export class AccountModel {
  @Field(() => Int)
  id!: number;

  @Field(() => String)
  currency!: string;

  @Field(() => String)
  balance!: string;

  @Field(() => String)
  available!: string;

  @Field(() => [TransactionModel])
  transactions!: TransactionModel[];
}
