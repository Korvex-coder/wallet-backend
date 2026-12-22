# Wallet Backend

A wallet backend built with NestJS, TypeScript, GraphQL, Prisma and PostgreSQL.

## Features

- User lookup by exact name.
- Account balances and available funds.
- Transaction history.
- Monthly income and expense statistics grouped by currency.
- Deposit, withdrawal and same-currency transfer mutations.
- Transactional protection against concurrent overdrafts.
- Two application replicas behind Nginx.
- Dedicated database migration container.
- Database-aware health checks.
- Automated integration tests.

## Technology stack

| Component | Technology |
| --- | --- |
| Language | TypeScript |
| Framework | NestJS |
| API | GraphQL / Apollo Server |
| ORM | Prisma |
| Database | PostgreSQL |
| Runtime | Node.js 24 |
| Infrastructure | Docker Compose |
| Reverse proxy | Nginx |
| Testing | Node.js test runner |

## Architecture

```mermaid
flowchart TD
    Client[GraphQL Client] --> Nginx
    Nginx --> App1[Application Replica 1]
    Nginx --> App2[Application Replica 2]
    App1 --> DB[(PostgreSQL)]
    App2 --> DB
    Migration[Migration Container] --> DB
```

The application is implemented as a modular monolith.
Both replicas use the same PostgreSQL database.
Financial consistency is enforced at the database level rather than
through process-local locks.

## Getting started

Requirements:

- Docker Engine or Docker Desktop.
- Docker Compose v2 or newer.
- Make is optional.

Start the application:

```bash
make up
```

Alternatively:

```bash
docker compose up --build -d
```

Check container status:

```bash
docker compose ps -a
```

Endpoints:

- GraphQL: http://localhost:3000/graphql
- Health check: http://localhost:3000/health

Stop the application:

```bash
docker compose down
```

The database volume is preserved when containers are stopped.

## Database initialization

A dedicated migration container runs Prisma migrations before
the application replicas start.

The initial migrations create the schema and populate the seed data.
Additional migrations synchronize primary key sequences, convert
monetary amounts to decimal values and create query indexes.

## Financial rules

- Monetary amounts are stored as DECIMAL(19,2).
- Monetary values are exposed as strings to preserve decimal precision.
- Completed incoming transactions increase the balance.
- Completed outgoing transactions decrease the balance.
- Active outgoing holds reduce available funds.
- Completed or failed child transactions close their parent holds.
- Monthly statistics use UTC calendar months.
- Statistics are grouped by currency.
- Transfers between accounts belonging to the same user are excluded
  from monthly income and expense statistics.
- Refunds and chargebacks are classified by transaction direction.
- Cross-currency transfer mutations are not supported.

## GraphQL API

### User query

```graphql
query {
  user(name: "Alice") {
    name
    accounts {
      currency
      balance
      available
      transactions {
        amount
        createdAt
      }
    }
    monthlyStats {
      month
      currency
      income
      expense
      count
    }
  }
}
```

### Deposit

```graphql
mutation {
  deposit(accountId: 101, amount: "100.00") {
    id
    amount
    status
    createdAt
  }
}
```

### Withdrawal

```graphql
mutation {
  withdrawal(accountId: 101, amount: "50.00") {
    id
    amount
    status
    createdAt
  }
}
```

### Transfer

```graphql
mutation {
  transfer(
    fromAccountId: 101
    toAccountId: 102
    amount: "25.00"
  ) {
    id
    amount
    status
    createdAt
  }
}
```

Mutation examples modify database records if executed.

## Concurrency

Mutations execute inside PostgreSQL transactions.

Affected account rows are locked using SELECT FOR UPDATE.
Transfers acquire account locks in ascending ID order.
Available funds are checked after acquiring the locks.

This prevents concurrent withdrawals through different application
replicas from spending the same available funds.

## Error handling

| Error code | Meaning |
| --- | --- |
| BAD_USER_INPUT | Invalid mutation arguments |
| NOT_FOUND | Account does not exist |
| INSUFFICIENT_FUNDS | Insufficient available funds |
| CONFLICT | Other business conflict |
| INTERNAL_SERVER_ERROR | Unexpected internal failure |

Unexpected internal errors are logged on the server.
Internal stack traces are not returned to GraphQL clients.

## Testing

Start PostgreSQL:

```bash
docker compose up -d db
```

Install dependencies:

```bash
npm ci
```

Create a separate test database on a fresh setup:

```bash
docker compose exec -T db createdb -U postgres wallet_test
```

Configure DATABASE_URL and TEST_DATABASE_URL to point to wallet_test.
Apply migrations to the test database:

```bash
npx prisma migrate deploy
```

Run the checks:

```bash
npm run lint
npm test
```

On Windows PowerShell, npm.cmd and npx.cmd can be used instead.

Verified results:

- 9 account balance checks passed.
- 36 Node.js test results passed.
- Concurrent withdrawal protection verified across two replicas.
- Clean deployment verified.
- Database persistence verified.
- GraphQL error handling verified.

See [TEST_RESULTS.md](TEST_RESULTS.md) for additional details.

## Known limitations

- Authentication and authorization are not implemented.
- Mutation idempotency is not implemented.
- Transaction history is loaded without pagination.
- Prisma CLI remains in the runtime dependency tree.
- Dependency audit reported five high-severity findings.
- Default database credentials are intended for local evaluation only.
- Nginx exposes an upstream address header for diagnostic purposes.
- This application is not ready for public financial operations.

## Development decisions

See [DECISIONS.md](DECISIONS.md) for architectural decisions,
template deviations and development assistance disclosure.

## Actual query results

The following responses were captured from the running GraphQL API
using the original seed dataset.

The original query omits currency from monthlyStats.
The currency field should be requested when interpreting statistics
for users with multiple currencies.

### Alice

```json
{
    "data":  {
                 "user":  {
                              "name":  "Alice",
                              "accounts":  [
                                               {
                                                   "currency":  "USD",
                                                   "balance":  "5723.68",
                                                   "available":  "5423.68",
                                                   "transactions":  [
                                                                        {
                                                                            "amount":  "2500.10",
                                                                            "createdAt":  "2025-12-15T09:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "0.10",
                                                                            "createdAt":  "2026-01-02T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "0.20",
                                                                            "createdAt":  "2026-01-02T10:05:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "45.67",
                                                                            "createdAt":  "2026-01-05T18:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "45.67",
                                                                            "createdAt":  "2026-01-06T03:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "1000.00",
                                                                            "createdAt":  "2026-01-10T12:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "2500.10",
                                                                            "createdAt":  "2026-01-15T09:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "199.99",
                                                                            "createdAt":  "2026-01-20T14:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "50.00",
                                                                            "createdAt":  "2026-01-25T11:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "20.00",
                                                                            "createdAt":  "2026-01-31T23:59:59.999Z"
                                                                        },
                                                                        {
                                                                            "amount":  "0.30",
                                                                            "createdAt":  "2026-02-01T00:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "12.34",
                                                                            "createdAt":  "2026-02-01T04:30:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "49.99",
                                                                            "createdAt":  "2026-02-03T11:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "33.33",
                                                                            "createdAt":  "2026-02-10T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "33.33",
                                                                            "createdAt":  "2026-02-11T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "33.33",
                                                                            "createdAt":  "2026-02-12T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "150.00",
                                                                            "createdAt":  "2026-02-14T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "75.25",
                                                                            "createdAt":  "2026-02-15T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "1100.00",
                                                                            "createdAt":  "2026-02-20T12:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "100.00",
                                                                            "createdAt":  "2026-02-28T22:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "300.00",
                                                                            "createdAt":  "2026-03-05T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "80.00",
                                                                            "createdAt":  "2026-03-06T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "64.50",
                                                                            "createdAt":  "2026-03-07T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "25.00",
                                                                            "createdAt":  "2026-03-08T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "25.00",
                                                                            "createdAt":  "2026-03-09T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "1000.00",
                                                                            "createdAt":  "2026-03-10T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "2500.10",
                                                                            "createdAt":  "2026-03-12T09:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "500.00",
                                                                            "createdAt":  "2026-03-20T12:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "200.00",
                                                                            "createdAt":  "2026-04-01T12:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "9.97",
                                                                            "createdAt":  "2026-12-01T08:00:00.000Z"
                                                                        }
                                                                    ]
                                               },
                                               {
                                                   "currency":  "USD",
                                                   "balance":  "501.23",
                                                   "available":  "301.23",
                                                   "transactions":  [
                                                                        {
                                                                            "amount":  "1000.00",
                                                                            "createdAt":  "2026-01-10T12:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "1.23",
                                                                            "createdAt":  "2026-02-01T00:00:01.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "500.00",
                                                                            "createdAt":  "2026-03-20T12:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "200.00",
                                                                            "createdAt":  "2026-04-01T12:00:00.000Z"
                                                                        }
                                                                    ]
                                               },
                                               {
                                                   "currency":  "EUR",
                                                   "balance":  "972.62",
                                                   "available":  "972.62",
                                                   "transactions":  [
                                                                        {
                                                                            "amount":  "1012.00",
                                                                            "createdAt":  "2026-02-20T12:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "19.99",
                                                                            "createdAt":  "2026-02-22T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "19.99",
                                                                            "createdAt":  "2026-02-23T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "19.99",
                                                                            "createdAt":  "2026-02-24T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "19.99",
                                                                            "createdAt":  "2026-03-03T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "0.70",
                                                                            "createdAt":  "2026-03-25T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "0.10",
                                                                            "createdAt":  "2026-03-26T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "500.00",
                                                                            "createdAt":  "2026-04-02T10:00:00.000Z"
                                                                        }
                                                                    ]
                                               },
                                               {
                                                   "currency":  "GBP",
                                                   "balance":  "0.00",
                                                   "available":  "0.00",
                                                   "transactions":  [

                                                                    ]
                                               }
                                           ],
                              "monthlyStats":  [
                                                   {
                                                       "month":  "2025-12",
                                                       "income":  "2500.10",
                                                       "expense":  "0.00",
                                                       "count":  1
                                                   },
                                                   {
                                                       "month":  "2026-01",
                                                       "income":  "2550.40",
                                                       "expense":  "265.66",
                                                       "count":  7
                                                   },
                                                   {
                                                       "month":  "2026-02",
                                                       "income":  "1012.00",
                                                       "expense":  "59.97",
                                                       "count":  4
                                                   },
                                                   {
                                                       "month":  "2026-02",
                                                       "income":  "226.77",
                                                       "expense":  "1212.33",
                                                       "count":  10
                                                   },
                                                   {
                                                       "month":  "2026-03",
                                                       "income":  "20.69",
                                                       "expense":  "0.10",
                                                       "count":  3
                                                   },
                                                   {
                                                       "month":  "2026-03",
                                                       "income":  "2500.10",
                                                       "expense":  "64.50",
                                                       "count":  2
                                                   },
                                                   {
                                                       "month":  "2026-12",
                                                       "income":  "0.00",
                                                       "expense":  "9.97",
                                                       "count":  1
                                                   }
                                               ]
                          }
             }
}
```

### Bob

```json
{
    "data":  {
                 "user":  {
                              "name":  "Bob",
                              "accounts":  [
                                               {
                                                   "currency":  "USD",
                                                   "balance":  "620.57",
                                                   "available":  "560.57",
                                                   "transactions":  [
                                                                        {
                                                                            "amount":  "1800.00",
                                                                            "createdAt":  "2026-01-15T09:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "250.00",
                                                                            "createdAt":  "2026-01-20T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "125.00",
                                                                            "createdAt":  "2026-02-02T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "150.00",
                                                                            "createdAt":  "2026-02-14T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "75.25",
                                                                            "createdAt":  "2026-02-15T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "500.00",
                                                                            "createdAt":  "2026-02-18T12:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "88.88",
                                                                            "createdAt":  "2026-03-01T07:59:59.999Z"
                                                                        },
                                                                        {
                                                                            "amount":  "400.00",
                                                                            "createdAt":  "2026-03-10T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "0.10",
                                                                            "createdAt":  "2026-03-15T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "0.10",
                                                                            "createdAt":  "2026-03-16T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "0.10",
                                                                            "createdAt":  "2026-03-17T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "60.00",
                                                                            "createdAt":  "2026-03-18T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "10.00",
                                                                            "createdAt":  "2026-03-19T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "400.00",
                                                                            "createdAt":  "2026-04-05T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "400.00",
                                                                            "createdAt":  "2026-04-20T10:00:00.000Z"
                                                                        }
                                                                    ]
                                               },
                                               {
                                                   "currency":  "EUR",
                                                   "balance":  "309.40",
                                                   "available":  "309.40",
                                                   "transactions":  [
                                                                        {
                                                                            "amount":  "460.00",
                                                                            "createdAt":  "2026-02-18T12:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "200.00",
                                                                            "createdAt":  "2026-02-19T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "50.00",
                                                                            "createdAt":  "2026-03-01T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "0.70",
                                                                            "createdAt":  "2026-03-25T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "0.10",
                                                                            "createdAt":  "2026-03-26T10:00:00.000Z"
                                                                        }
                                                                    ]
                                               },
                                               {
                                                   "currency":  "EUR",
                                                   "balance":  "150.00",
                                                   "available":  "116.67",
                                                   "transactions":  [
                                                                        {
                                                                            "amount":  "200.00",
                                                                            "createdAt":  "2026-02-19T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "50.00",
                                                                            "createdAt":  "2026-03-01T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "33.33",
                                                                            "createdAt":  "2026-03-02T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "100.00",
                                                                            "createdAt":  "2026-03-04T10:00:00.000Z"
                                                                        }
                                                                    ]
                                               }
                                           ],
                              "monthlyStats":  [
                                                   {
                                                       "month":  "2026-01",
                                                       "income":  "1800.00",
                                                       "expense":  "250.00",
                                                       "count":  2
                                                   },
                                                   {
                                                       "month":  "2026-02",
                                                       "income":  "460.00",
                                                       "expense":  "0.00",
                                                       "count":  1
                                                   },
                                                   {
                                                       "month":  "2026-02",
                                                       "income":  "125.00",
                                                       "expense":  "575.25",
                                                       "count":  3
                                                   },
                                                   {
                                                       "month":  "2026-03",
                                                       "income":  "0.10",
                                                       "expense":  "0.70",
                                                       "count":  2
                                                   },
                                                   {
                                                       "month":  "2026-03",
                                                       "income":  "10.00",
                                                       "expense":  "489.18",
                                                       "count":  6
                                                   },
                                                   {
                                                       "month":  "2026-04",
                                                       "income":  "400.00",
                                                       "expense":  "400.00",
                                                       "count":  2
                                                   }
                                               ]
                          }
             }
}
```

### Charlie

```json
{
    "data":  {
                 "user":  {
                              "name":  "Charlie",
                              "accounts":  [
                                               {
                                                   "currency":  "USD",
                                                   "balance":  "1047.23",
                                                   "available":  "1047.23",
                                                   "transactions":  [
                                                                        {
                                                                            "amount":  "1000.00",
                                                                            "createdAt":  "2026-01-01T01:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "250.00",
                                                                            "createdAt":  "2026-01-20T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "77.77",
                                                                            "createdAt":  "2026-01-22T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "125.00",
                                                                            "createdAt":  "2026-02-02T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "120.00",
                                                                            "createdAt":  "2026-02-05T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "120.00",
                                                                            "createdAt":  "2026-02-06T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "120.00",
                                                                            "createdAt":  "2026-03-02T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "5000.00",
                                                                            "createdAt":  "2026-03-03T10:00:00.000Z"
                                                                        }
                                                                    ]
                                               },
                                               {
                                                   "currency":  "GBP",
                                                   "balance":  "0.00",
                                                   "available":  "0.00",
                                                   "transactions":  [
                                                                        {
                                                                            "amount":  "300.00",
                                                                            "createdAt":  "2026-03-04T10:00:00.000Z"
                                                                        },
                                                                        {
                                                                            "amount":  "300.00",
                                                                            "createdAt":  "2026-03-05T10:00:00.000Z"
                                                                        }
                                                                    ]
                                               }
                                           ],
                              "monthlyStats":  [
                                                   {
                                                       "month":  "2026-01",
                                                       "income":  "1250.00",
                                                       "expense":  "77.77",
                                                       "count":  3
                                                   },
                                                   {
                                                       "month":  "2026-02",
                                                       "income":  "0.00",
                                                       "expense":  "245.00",
                                                       "count":  2
                                                   },
                                                   {
                                                       "month":  "2026-03",
                                                       "income":  "120.00",
                                                       "expense":  "0.00",
                                                       "count":  1
                                                   }
                                               ]
                          }
             }
}
```
