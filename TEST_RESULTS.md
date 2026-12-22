# Integration Test Results

Test date: 2026-12-22

## Docker deployment

- PostgreSQL: healthy.
- Migration container: exited with code 0.
- Application replica 1: healthy.
- Application replica 2: healthy.
- Nginx: running.
- Docker build duration: 214.9 seconds.

## Load balancing

Ten sequential HTTP requests were sent through Nginx.

- Successful responses: 10/10.
- HTTP errors: 0.
- Replica 1 (172.18.0.3): 5 requests.
- Replica 2 (172.18.0.4): 5 requests.
- Observed distribution: round robin.

## Cross-replica withdrawal concurrency

A temporary test account was created and funded through GraphQL.

- User ID: 12.
- Account ID: 1005.
- Currency: USD.
- Initial balance: 1000.00.
- Deposit transaction ID: 78.
- Concurrent withdrawal requests: 2 x 700.00.

An external PostgreSQL transaction acquired a row-level lock
before both withdrawal requests were submitted directly to
separate application replicas.

PostgreSQL pg_stat_activity confirmed simultaneous lock waits:

| Replica | PID | Wait event | Blocking PID |
| --- | --- | --- | --- |
| 1 | 1743 | transactionid | 1753 |
| 2 | 1744 | tuple | 1743 |

After releasing the external lock:

- Replica 1: withdrawal completed, transaction ID 79.
- Replica 2: rejected with Insufficient available funds.
- Successful withdrawals: 1.
- Rejected withdrawals: 1.
- Final GraphQL balance: 300.00.
- Final GraphQL available balance: 300.00.
- Independently calculated SQL balance: 300.00.
- Persisted transactions: 2.

Result: PASS for the tested concurrency scenario.

## Known limitations

- The insufficient funds error is currently classified as
  INTERNAL_SERVER_ERROR with status 409 in GraphQL extensions.
- The concurrency test covers one specific contention scenario.
- Container IP addresses and process IDs are specific to this run.
- Authentication and mutation idempotency are not implemented.

## Clean deployment

A separate Compose project was created with an empty
PostgreSQL volume and independent host ports.

- Cached Docker build: 4.6 seconds.
- Infrastructure startup: 17.6 seconds.
- All five migrations applied successfully.
- Migration container exit code: 0.
- Both application replicas: healthy.
- Seed users: 10.
- Seed accounts: 19.
- Seed transactions: 70.
- Health endpoint: status ok, database up.

Result: PASS.

## Data persistence

A control user named PersistenceTest was inserted.

- Generated user ID: 11.
- All containers and the network were removed using compose down.
- The PostgreSQL volume was preserved.
- Infrastructure restart: 19.3 seconds.
- Control user remained in the database.
- Users after restart: 11.
- Accounts after restart: 19.
- Transactions after restart: 70.
- Migration result: No pending migrations to apply.

Result: PASS.

## Deployment test limitations

- Clean deployment used cached Docker build layers.
- Persistence was tested across container recreation.
- Backup and disaster recovery were not tested.

## Final verification

- Apollo Server updated from 5.5.3 to 5.5.5.
- ESLint completed successfully.
- All 9 account balance checks passed.
- All 36 Node.js test results passed.
- Docker build completed successfully.
- Both application replicas reported healthy.
- Migration container exited with code 0.
- GraphQL endpoint returned the expected Alice balances.
- Invalid mutations returned the expected error codes.
- Stack traces were absent from the tested GraphQL responses.
- Original database records preserved: 10 users, 19 accounts, 70 transactions.
- Published database and HTTP ports are bound to localhost.

## Known limitations

- npm audit --omit=dev reported five high-severity dependency findings.
- Apollo Server 5.5.5 did not resolve the GraphQL Tools advisory.
- Prisma CLI remains in the runtime dependency tree.
- The experimental peer-dependency pruning was reverted.
- Authentication, authorization and mutation idempotency are not implemented.
- This deployment is intended for local evaluation, not public financial operations.
