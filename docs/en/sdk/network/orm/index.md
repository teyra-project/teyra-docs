# Typed ORM

A note has a `title` in your program and a `heading` column in an existing database. Map them once, find a note by its integer key and test both possible outcomes. The examples run against SQLite in memory.

## Map a type to a table

Save the first file as `orm.te`. An `entity` declaration describes fields and types to the compiler. `entitySchema<Note>()` makes that information available to the library. The catalog specifies physical names, nullability, the primary key and uniqueness. The SQLite profile checks support for those types.

<<< @/../examples/orm.te{te}

In an application, you can build the catalog at startup and pass it to data access functions. This example constructs it on each call to show the entire path from schema to result.

## Look up a row

Create `orm-lookup-test.te` next to the first file and run `teyra test orm-lookup-test.te --memory-check`. Closing the connection discards the temporary database.

<<< @/../examples/orm-lookup-test.te{te}

1. `field<"id">()` ties a field name to its type. Filtering on `id` requires an `i64`. Try a string key or a misspelled field name to see a compiler error before SQL runs.
2. `compile()` returns SQL, parameters and column metadata. Pass `plan.query.parameters` to `bind` separately from the SQL text.
3. `materializeCheckedSqliteRow` checks values against the projection. `decodeCheckedEntity<Note>` needs each public field of a single entity exactly once. For partial projections, read individual columns from the checked row.
4. `Ok(null)` means the record is absent. Query and decoding failures propagate as `Err`. The `must` helper stops the test on failure.

For joins, add a relation to the catalog and start with `checkedOrmQuery`. When loading children for many parents, consider [batch loading](/en/sdk/api/std/orm/provider_profiles/#item-planTypedRelationBatch) to avoid a query per parent.

## Create the table once

Save `orm-migration-test.te` beside `orm.te`. The test migrates an empty database, repeats the same migration and inspects a proposed table drop.

<<< @/../examples/orm-migration-test.te{te}

This test derives its checksum from a known plan. Before changing a real database, review `statementAt(i)`, `issueAt(i)` and `manifest()`, store the approved `checksum()` separately and supply it when applying the plan. Give a new change its own ID. If `executable()` returns `false`, review the issues and plan any necessary data movement manually.

[Metadata](/en/sdk/api/std/orm/checked_metadata/) · [Catalog](/en/sdk/api/std/orm/checked_adapter/) · [Typed queries](/en/sdk/api/std/orm/provider_profiles/) · [Decoding](/en/sdk/api/std/orm/entity_decode/) · [Migration review](/en/sdk/api/std/orm/migration_review/) · [Drivers](/en/sdk/network/database/)
