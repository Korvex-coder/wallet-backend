# Decisions

Architectural decisions, implementation rationale, and development process.


## Money type

Chosen: `DECIMAL(19,2)` in PostgreSQL, Decimal in Prisma, String in GraphQL.

Float can introduce precision errors during calculations.
DECIMAL(19,2) stores up to 19 digits, with 17 digits before
the decimal point and 2 after it.

String is used in GraphQL to avoid converting monetary values
to Float and potentially losing precision.

With Float, the README would contain numeric values without
quotation marks and could contain floating-point inaccuracies.


## Primary keys and seed data

Chosen: SERIAL ids with synchronized sequences.

After seeding, the sequences were not synchronized with
the existing IDs. The first automatic insert could fail
because of a duplicate primary key.

The PostgreSQL setval function was used to synchronize
the sequences with the maximum existing IDs.
After the migration, the next user ID was 11 instead of 1.


## Balance and available

Chosen: Completed transactions and active outgoing holds.

Balance is calculated using completed incoming and outgoing
transactions. Available funds equal balance minus active
outgoing holds.

For example, with a balance of 1000 USD and a hold of 300 USD,
the balance remains 1000 USD and available funds are 700 USD.

If a FAILED child transaction closes the hold through parent_id,
the reserved funds become available again.

In the seed data, Alice's account 101 has a balance of 5723.68
USD and an active hold of 300.00 USD, leaving 5423.68 USD available.


## Monthly stats

Chosen: UTC calendar months and separate statistics per currency.

Only completed transactions are included in monthly statistics.
Incoming external transactions count as income and outgoing
external transactions count as expenses.

Transfers between the user's own accounts are excluded because
they do not change the user's total funds.

Refunds and chargebacks are classified by transaction direction.
Months are determined using UTC.

Different currencies are calculated separately.
For example, receiving 1000 USD and 500 EUR produces two
separate income entries. An internal transfer of 300 USD
does not increase income, expenses or transaction count.


## Mutations and concurrency

Chosen: PostgreSQL transactions and row-level locking.

SELECT FOR UPDATE is used to synchronize concurrent
operations across application replicas.

The second replica waits until the first transaction
finishes. It then checks the updated available balance.

If the remaining funds are insufficient, the second
withdrawal is rejected.

For transfers, both accounts are locked in ascending ID
order to prevent deadlocks between concurrent transfers.

Balance validation and transaction creation are performed
inside the same database transaction.


## Nested data in GraphQL

Chosen: Batched data loading within a Repeatable Read transaction.

Loading transactions separately for every account increases
execution time and database workload. Batch loading reduces
the number of database requests.

The implementation uses two main Prisma calls: findFirst
to load the user and accounts, and findMany to load transactions
and related child transaction statuses.

For Alice, four SQL SELECT statements were observed:
users, accounts, transactions and child transaction statuses.

The same loaded data is used to calculate balances,
available funds and monthly statistics.

Repeatable Read provides a consistent database snapshot.

A current limitation is that transaction history is loaded
even when the transactions field is not requested.


## Database initialization

Chosen: A dedicated migration container.

Running migrations concurrently in multiple application
replicas can cause deployment errors, lock contention
and startup delays.

A dedicated migration container runs prisma migrate deploy
after PostgreSQL becomes healthy.

Application replicas start only after the migration
container completes successfully.

If migrations fail, dependent replicas do not start
during the initial deployment.

Prisma tracks applied migrations in the _prisma_migrations
table, preventing successful migrations from being
applied again.


## Dockerfile

Chosen: Multi-stage Docker build with a separate migration target.

A multi-stage build reduces the final image size and
removes unnecessary development dependencies.

The TypeScript compiler is required during compilation
but is not needed to execute compiled JavaScript.

The runtime image contains Node.js, compiled JavaScript,
production dependencies and the generated Prisma Client.

The application runs as a non-root user.

The final application image has a reported disk usage
of 899 MB and a content size of 190 MB.

Both replicas became healthy in approximately 35 seconds
during the final deployment. Exact application startup
time was not measured separately.


## Template conventions

Chosen: Selected template conventions with architectural changes.

In-memory locks are not shared between application replicas.
PostgreSQL row-level locking provides a shared synchronization
mechanism.

Local balance caching can return outdated values after
another replica changes the balance. Therefore, balances
are calculated using database records without local caching.

The implementation uses a modular monolith instead of
microservices and CQRS to reduce architectural complexity.

Decimal arithmetic replaces JavaScript Number for monetary
calculations.

A dedicated migration container replaces migrations
executed by every replica.

A multi-stage Docker build reduces unnecessary dependencies
in the runtime image.

The Node.js test runner replaces Jest to avoid adding
another testing framework.

The internal application port is 3000 instead of 3917.

The original Git commit conventions and English-language
documentation conventions are retained.


## What I delegated

Chosen: AI-assisted development with practical verification.

I configured the local development environment, managed the Git repository, executed database migrations, built and deployed Docker containers, and performed manual application testing.

I used AI assistance for architectural design, code generation, business logic implementation, debugging, test development, and technical documentation.

I understand the importance of independent engineering skills and the ability to develop software without AI assistance. At the same time, I consider the effective use of modern AI tools an important professional competency in software engineering.

When used responsibly, AI can accelerate development, support technical research, help identify potential problems, and improve engineering productivity.

I acknowledge that my use of AI during this assignment differs from the stated requirements. However, I did not treat generated solutions as automatically correct. I studied the proposed implementation, examined the underlying technical principles, executed the implementation steps, and verified the results in my local environment.

The implementation was validated through automated tests, manual GraphQL queries and mutations, database consistency checks, concurrent operations across two application replicas, and clean deployment testing.

The development tools included VS Code, Git, Prisma CLI, TypeScript Compiler, ESLint, PostgreSQL, Docker Compose, Node.js Test Runner, and npm audit.

I believe that the value of a software engineer lies not only in writing code, but also in understanding architectural decisions, selecting appropriate technologies, evaluating risks, identifying errors, validating results, and taking responsibility for the final product.

In my view, AI should complement engineering expertise rather than replace it.
