import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType('MonthlyStats')
export class MonthlyStatsModel {
  @Field(() => String)
  month!: string;

  @Field(() => String)
  currency!: string;

  @Field(() => String)
  income!: string;

  @Field(() => String)
  expense!: string;

  @Field(() => Int)
  count!: number;
}
