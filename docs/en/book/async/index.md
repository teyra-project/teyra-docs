# Async tasks

An `async fn` describes work that returns a future. `await` suspends the current task so the loop can run other work while waiting for a timer or I/O.

<<< @/../examples/timer.te{te}

## Propagating errors

Use `(await operation())?` for an operation whose future resolves to a result. Parentheses make the wait happen before the result is unwrapped. Use `defer` to release resources you acquired after a successful call.

In a windowed app, start work in events or lifecycle handlers. Keep cancellation with the task and invoke it when the screen closes or its scope ends. [Events and effects](/en/sdk/state/events/) shows where this boundary belongs.
