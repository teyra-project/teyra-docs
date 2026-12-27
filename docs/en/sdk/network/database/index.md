# Database drivers

Choose a driver based on where your data lives and who provides the connection.

| Task | Import | Requirement |
| --- | --- | --- |
| Local state and tests | [std/db/sqlite](/en/sdk/api/std/db/sqlite/) | SQLite and a file or `:memory:` |
| Queries to a PostgreSQL server | [std/db/postgresql](/en/sdk/api/std/db/postgresql/) | libpq and a connection string |
| In-process analytics | [std/db/duckdb](/en/sdk/api/std/db/duckdb/) | A compatible libduckdb |
| Send rows to ClickHouse | [std/db/clickhouse](/en/sdk/api/std/db/clickhouse/) | An HTTP endpoint |
| MySQL text queries | [std/db/mysql](/en/sdk/api/std/db/mysql/) | A `MysqlTransport` implementation from your application |
| Documents and collections | [std/db/mongodb](/en/sdk/api/std/db/mongodb/) | A MongoDB server supporting the intended operation |
| Caching, subscriptions and streams | [std/db/redis/client](/en/sdk/api/std/db/redis/client/) | A TCP connection to Redis |

## SQLite from open to close

The program prints `Received one row`. First, `prepare` parses the statement. Then `bind` supplies its value separately from the SQL. Positions in `SqlParameter` start at zero. Each `step` yields `Row` or `Done`. For multiple rows, repeat until `Done`. The `defer` blocks run in reverse order, releasing the statement before the connection.

<<< @/../examples/sqlite.te{te}

To convert a result to an application object, see the [notes ORM example](/en/sdk/network/orm/). It also tests the missing-record case.

## PostgreSQL and operation outcomes

Use `query` for a synchronous command, `queryAsync` to work through an I/O loop, or `queryAsyncUntil` for a monotonic deadline. Keep all queries in a transaction on the same connection. When borrowing [from a pool](/en/sdk/api/std/db/postgresql/pool/), keep the lease until the transaction has ended.

If a write fails, inspect `DbError.outcome` from [std/db/core](/en/sdk/api/std/db/core/).

| Outcome | What is known | Next step |
| --- | --- | --- |
| `NotSubmitted` | The driver did not send the operation | Correct the parameters or restore the connection |
| `KnownFailure` | Failure is confirmed | Inspect `kind` and the transaction state |
| `Unknown` | The reply cannot establish the outcome | Look up the operation by its key before resubmitting |

## DuckDB and missing values

Run this test with libduckdb installed. The program owns its materialized result, so it can read both cells after closing the statement, connection and database. The first cell contains zero. For the second cell `isNull` returns `true` and `intAt` reports an error.

<<< @/../examples/providers/duckdb-result-test.te{te}

## Documents and wire messages

Use [`findFirst`](/en/sdk/api/std/db/mongodb/collection/#item-findFirst) to look up a document. For recorded packets, [BSON](/en/sdk/api/std/mongodb/bson/) and [OP_MSG](/en/sdk/api/std/mongodb/opmsg/) work in memory without a MongoDB connection. In the test, the first read lacks the last byte. Keep the entire prefix until the next read. After `Complete`, discard exactly `consumed` bytes from the buffer.

<<< @/../examples/bson-message-test.te{te}

Redis has its own [reply and push example](/en/sdk/network/redis/). To measure database operations, see the [DbOtel wrappers](/en/sdk/api/std/db/otel/). Before enabling statement capture, review which data could appear in traces.
