# SQLite, PostgreSQL, and MongoDB

`std/db/sqlite`, `std/db/postgresql` · The provider's libraries must be available.

SQLite supports local files and in-memory databases. Prepare a statement, bind parameters, execute a step, and finalize the statement. Pass user-supplied values as `SqlParameter`.

<<< @/../examples/sqlite.te{te}

## PostgreSQL and transactions

For PostgreSQL, use `connect`, `query` or `queryAsync`, then `close`. If several operations share locks, run them in one transaction on the same connection or pool lease. See [typed ORM](/en/sdk/network/orm/) for checked mappings between entities and columns.

## MongoDB

`std/db` groups drivers and their common error and operation types. Application code uses `std/db/mongodb` to connect and run commands, and `std/db/mongodb/collection` to work with collections.

The client uses two lower-level modules. `std/mongodb/bson` encodes and decodes BSON documents. `std/mongodb/opmsg` reads and builds MongoDB wire messages. You can use the BSON codec on its own for in-memory documents.

[MongoDB driver](/en/sdk/api/std/db/mongodb/) · [Collection operations](/en/sdk/api/std/db/mongodb/collection/) · [BSON](/en/sdk/api/std/mongodb/bson/) · [OP_MSG](/en/sdk/api/std/mongodb/opmsg/)
