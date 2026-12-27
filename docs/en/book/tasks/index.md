# Tasks, groups, and contexts

An `async fn` returns a `Future<T>`. Await it to get the completed result. For an error-bearing task, `(await request())?` unwraps the result after waiting. `Deferred<T>` separates creating a future from resolving it. The task library provides cancellation, waiting for multiple tasks, and groups with bounded activity.

## Group boundaries

`withTasks` creates a structured group. Finishing the body waits for children, including work they started in the same group. On cancellation, active `defer` blocks run. Place cleanup in the scope that acquires the resource.

<<< @/../examples/structured-tasks.te{te}

## Execution context

A `Context<T>` is a typed key. `with` binds it to a value for the duration of a callback. `get` returns an optional value and `require` expects an active binding. Choose local, synchronous, or inheritable context behavior according to which scopes and futures need the value.

<<< @/../examples/typed-context.te{te}

[std/tasks API](/en/sdk/api/std/tasks/) · [std/context API](/en/sdk/api/std/context/) · [Borrows across await](/en/book/scoped-borrows/)
