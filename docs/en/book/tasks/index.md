# Tasks, groups, and contexts

An `async fn` returns a `Future<T>`. Await it to get the completed result. For an error-bearing task, `(await request())?` unwraps the result after waiting. `Deferred<T>` separates creating a future from resolving it. The task library provides cancellation, waiting for multiple tasks, and groups with bounded activity.

## Group boundaries

`withTasks` creates a structured group. Finishing the body waits for children, including work they started in the same group. On cancellation, active `defer` blocks run. Place cleanup in the scope that acquires the resource.

<<< @/../examples/structured-tasks.te{te}

## Execution context

A `Context<T>` is a typed key. `with` binds it to a value for the duration of a callback. `get` returns an optional value and `require` expects an active binding. Choose local, synchronous, or inheritable context behavior according to which scopes and futures need the value.

<<< @/../examples/typed-context.te{te}

[std/tasks API](/en/sdk/api/std/tasks/) · [std/context API](/en/sdk/api/std/context/) · [Borrows across await](/en/book/scoped-borrows/)

## A bounded queue

Suppose one computation produces text faster than another can process it. Put a [Channel](/en/sdk/api/std/channel/#item-Channel) between them. The first argument of `make` limits buffered elements, the second limits waiting operations. This test leaves room for one item.

<<< @/../examples/channel-lifecycle-test.te{te}

Notice the three outcomes of `trySend`. Success means the value was enqueued, `Ok(false)` means try later and an `Err` after closure means a retry cannot succeed. When a sender should wait for capacity, use `await inbox.send(value)` and handle its result.

Why put `checkInbox` in its own function? Channel creation has a `string` error, while channel operations use `ChannelError`. The `?` operator propagates the original error type. The helper preserves that type until the test boundary.

## Choosing a mechanism

| Situation | Approach |
| --- | --- |
| All child operations must finish | [withTasks](/en/sdk/api/std/tasks/#item-withTasks) |
| One failed job should notify its siblings | [ErrGroup](/en/sdk/api/std/tasks/errgroup/#item-ErrGroup). Check the token in each body and call `wait` from outside |
| Two callers ask for the same key concurrently | [SingleFlight](/en/sdk/api/std/tasks/singleflight/#item-SingleFlight). Results are not cached after completion |
| One answer suffices and the other can be cancelled | [select2](/en/sdk/api/std/channel/#item-select2) |
| Waiting must have a deadline | [withTimeout](/en/sdk/api/std/channel/#item-withTimeout). A timeout cancels the input |
| Work occupies the CPU for a long time | A [worker pool](/en/sdk/api/std/tasks/workers/#item-WorkerPool) on supported targets. `spawn` alone keeps computation on the cooperative executor |

On group shutdown, distinguish a cancellation request from resource retirement. `cancel` signals members, while `cancelAndDrain` lets you wait for task frames to retire. Wait **outside the group** to avoid waiting for your own frame.
