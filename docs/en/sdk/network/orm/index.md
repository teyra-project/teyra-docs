# Typed ORM

`std/orm` · Entity catalogs, checked queries, and migrations.

An `entity` declares a typed entity. Get its schema through `entitySchema<T>()`. Map table and column names in a catalog so checked operations can resolve fields and relations.

<<< @/../examples/orm.te{te}

## From catalog to query

For related rows, add a relation to `CheckedOrmCatalogConfig.relations`. `compileCheckedJoinSelect` checks projections and join properties and returns SQL with parameters. SQLite also has `prepareCheckedOrmExecution` and `executeCheckedSqliteResult`. For PostgreSQL-specific operations, use the provider adapter or a named parameterized query.

A catalog maps an existing database schema. Run migrations separately and check them against a copy containing representative data.
