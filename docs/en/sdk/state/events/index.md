# Events and effects

`std/reactivity` · Shared library.

`event<T>()` declares a typed event. `emit` delivers a payload to active subscribers. `subscribe` returns an unsubscribe function. The callback's second argument is its active scope.

<<< @/../examples/events.te{te}

## Run asynchronous work in an effect

`effect<P, D, E>` accepts a handler for parameters `P` and represents work that completes with data `D` or error `E`. `call` returns a future. Call the effect from an action and reflect pending and completed states in your model. Use `Owner.onCleanup` or `Scope.onCleanup` to unsubscribe and stop work.
