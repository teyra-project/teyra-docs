# Stores and derived values

`std/reactivity` · Shared library.

`store(initial)` holds source state. `computed` derives a value and tracks store reads in its callback. `get()` returns a snapshot, and `update` modifies the value in place through a reference.

<<< @/../examples/cart.te{te}

## Share models across views

Keep shared application data in stores. Desktop and mobile views can read the same data while managing their own focus and layout. Keep derived calculations in computed values and use [effects](/en/sdk/state/events/) for I/O.

Use `Store.inspect` or `Signal.inspect` when a short borrowed read is enough for a large value.

## Several writes, one outcome

The cart above starts at 5250. Adding another item raises the subtotal to 9400 and makes delivery free. Both values follow from the cart contents. There is no separate write to keep the total current.

A transfer between accounts has another requirement. If the transfer fails, both balances must stay unchanged. In the `main` SDK [transactionResult](/en/sdk/api/std/reactivity/#item-transactionResult) honors an `Err` returned by the body itself. Check the balances and count notifications separately.

<<< @/../examples/main/rollback-test.te{te}

Replace `Err("Transfer declined")` with `Ok(null)` and assert `toBeOk()`. Now expect 10 and 20, and one notification for `debit`. Calling `stop` removes the subscription.

| Goal | Operation |
| --- | --- |
| Derive a value | `computed` reading source stores |
| Publish writes together even on a body error | `batchResult` |
| Undo graph writes on `Err` | `transactionResult` |
| Reverse a server change | Coordinate with the server or use a database transaction |

Rolling back graph writes cannot undo an HTTP request or a file write. Keep these effects outside the local transaction.

[Graph operations](/en/sdk/api/std/reactivity/) · [Model isolation](/en/sdk/state/scopes/) · [Queries](/en/sdk/state/query/)

## What a computed value sees inside a transaction

On `main`, reading a `computed` value within a transaction accounts for writes already made there. Subscribers see changes only after a successful commit. The cart total starts at 2. Within the first transaction it reads 6 and then 12. Only 12 reaches the history. In the second transaction a temporary price change takes the total to 15, but a rejection restores 12.

<<< @/../examples/main/transaction-reads-test.te{te}

Rollback applies to the reactive graph. External requests, file writes and ordinary `Shared` mutations need their own failure handling. Perform irreversible actions after the transaction succeeds.
