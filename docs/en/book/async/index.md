# Async tasks

A store checking inventory may find that an item is sold out, get a catalog error, or close the screen before a reply arrives. In the first two cases the request finished and there is a result to inspect. In the third case we need a way to stop work. Start with a timer, then try all three cases without a network connection.

## 1. Start a task and wait for it

Save this example in `timer.te` and run `teyra run timer.te`.

<<< @/../examples/timer.te{te}

The program prints `Ready` and exits with code `0`. Follow the execution in order.

1. Calling `report()` schedules a task and returns a [`Future<null>`](/en/sdk/api/std/tasks/#item-Future). The function has no useful return value.
2. At `await report()`, `main` waits for the task to finish. The executor can now start `report`.
3. Calling [`sleep(25)`](/en/sdk/api/std/time/#item-sleep) starts a 25-millisecond timer. While the timer is pending, `await` suspends this task so the executor can run other work. The exact time of resumption depends on the load.
4. After printing the line, `report` finishes. The `main` function resumes and returns the exit code.

Marking a function `async` does not create a separate thread for a long computation. A large synchronous loop makes other tasks on the same executor wait.

**Check the version difference.** Temporarily remove `await` before `report()`. In Preview 6, this program passes the check and exits without printing `Ready`. In `main`, the compiler reports `unused Future`. Explicitly discarding the result with `const _ = report()` also lets `main` exit without waiting. Restore `await`.

## 2. Unwrap two layers of results

Save this example in `workshop-await.te`. The function `stock` simulates a server by waiting for a timer and providing fixed replies. The function `afterSale` calculates how many units would remain after selling one. It leaves the inventory unchanged.

<<< @/../examples/workshop-await.te{te}

~~~bash
teyra run workshop-await.te
~~~

~~~text
7: remaining 2
8: sold out
9: unknown item
~~~

The declaration `async fn stock(id: int): Result<int, string>` specifies the type of the reply **after the wait**.

| Expression | Type | What happened |
| --- | --- | --- |
| `stock(id)` | `Future<Result<int, string>>` | Work is scheduled. The reply may still be pending |
| `await pending` | `Result<int, string>` | The reply contains a count or an error |
| `(await pending)?` | `int` on success | `Ok` provides the number. `Err` immediately returns the same error from `afterSale` |

Item 8 is in the catalog, so `stock` returns `Ok(0)`. The decision that a sale is impossible belongs to `afterSale`. For item 9, the error comes from `stock` itself. The [`?` operator](/en/book/errors/) propagates it, skipping the zero check and the subtraction. The function `report` picks a message using `match`.

To see the two steps, replace `(await pending)?` with `await pending` and run `teyra check workshop-await.te`. The compiler expects `int` and receives `Result<int, string>`. Restore the parentheses and `?`.

## 3. Wait for independent replies

In the previous program, `main` waits for each call before starting the next one. For independent requests, you can obtain both futures first and then wait. In this test, control the order of replies directly to avoid relying on the duration of two timers.

<<< @/../examples/workshop-order-test.te{te}

~~~bash
teyra test workshop-order-test.te --memory-check
~~~

The function [`deferred<int>()`](/en/sdk/api/std/tasks/#item-deferred) returns a `Deferred<int>`. The sender can call [`resolve(value)`](/en/sdk/api/std/tasks/#item-Deferred.resolve). The receiver gets a `Future<int>` through `future()`. The task `doubled` waits for this input and multiplies it by two.

First the test sends `5` to the second task and receives `10`. The first task is still waiting. Only after checking the second result does the test send `3` to the first task and receive `6`. Moving `await first` ahead of `firstReply.resolve(3)` would block progress. The test itself is responsible for sending that reply.

## 4. Cancel a request on exit

Once a screen closes, a late reply should no longer change its state. Test explicit cancellation and automatic cancellation when a parent task exits.

<<< @/../examples/workshop-cancel-test.te{te}

~~~bash
teyra test workshop-cancel-test.te --memory-check
~~~

Cancellation is a separate state of a `Future`. The earlier `"sold out"` message was an error value inside a completed `Result`.

In the first test, [`cancel()`](/en/sdk/api/std/tasks/#item-Future.cancel) returns `true` when it cancels a pending operation. Both the late attempt to supply a reply and the second cancellation return `false`.

In the second test, [`ownFuture(request)`](/en/sdk/api/std/tasks/#item-ownFuture) ties the request to the current task, `leaveScreen`. The task returns `7` normally. When it finishes, it cancels the pending request. A second call to `reply.future()` observes the cancellation because it refers to the same operation.

Register a `defer` immediately after acquiring a resource. Cleanup runs when the scope ends, including on an early return through `?`. Cancelling a wait cannot undo a write that the server has already made.

**Practice.** In the second test, replace `ownFuture(request)` with `request`. After `leaveScreen` exits, expect `false` from `isCancelled()` and `true` from `reply.resolve(42)`. Restore the ownership link and the original assertions. If several child operations must finish before you leave, see [task groups](/en/book/tasks/).

[Borrowing across await](/en/book/scoped-borrows/) · [Events and effects](/en/sdk/state/events/) · [Application lifecycle](/en/sdk/ui/app/)
