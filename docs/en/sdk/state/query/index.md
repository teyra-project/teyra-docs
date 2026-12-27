# Queries and loading state

`std/query` connects an asynchronous handler to reactive `data`, `error`, and `pending` signals. Call the query with its parameter. After the handler completes, read `data` or subscribe a view to it. This example uses a local handler in place of a network transport.

<<< @/../examples/query-state.te{te}

## Concurrent calls

By default, `TakeLatest` keeps the latest call's result. `TakeFirst` lets the first active request finish, `TakeEvery` runs each call, and `Queue` runs them sequentially. Configure retries, timeout, and debounce in `QueryOptions`.

Use `mutation` to update data. `MutationOptions` can supply an optimistic update, a rollback for errors, and invalidation of related queries. Use a [fetch](/en/sdk/network/fetch/) handler for HTTP transport.

[std/query API](/en/sdk/api/std/query/) · [Events and effects](/en/sdk/state/events/)
