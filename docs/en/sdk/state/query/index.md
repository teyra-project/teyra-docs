# Queries and loading state

`std/query` connects an asynchronous handler to reactive `data`, `error`, and `pending` signals. Call the query with its parameter. After the handler completes, read `data` or subscribe a view to it. This example uses a local handler in place of a network transport.

<<< @/../examples/query-state.te{te}

## Concurrent calls

By default, `TakeLatest` keeps the latest call's result. `TakeFirst` lets the first active request finish, `TakeEvery` runs each call, and `Queue` runs them sequentially. Configure retries, timeout, and debounce in `QueryOptions`.

Use `mutation` to update data. `MutationOptions` can supply an optimistic update, a rollback for errors, and invalidation of related queries. Use a [fetch](/en/sdk/network/fetch/) handler for HTTP transport.

[std/query API](/en/sdk/api/std/query/) · [Events and effects](/en/sdk/state/events/)

## Event-driven search and unsubscribe

A search box can subscribe when a screen opens and disconnect on exit. In the `main` SDK [trigger](/en/sdk/api/std/query/#item-trigger) returns a function that removes that connection. Cancelling an in-flight operation is a separate concern.

<<< @/../examples/main/query-trigger-test.te{te}

Here the length of the search term stands in for a response. The `ready` future waits for the first result without a timer. The `"notes"` event sets a five-character parameter. After `stop()` the seven-character `"ignored"` event must leave the parameter alone. Calling `refresh()` repeats the saved parameter so the result remains 5.

**Isolation check.** Event emission and reading the result happen in one [model scope](/en/sdk/state/scopes/). Dispose of a scope with its owner.
