# Events and effects

A cart has a quantity, a Calculate button and a price request. Keep the quantity in a [store](/en/sdk/state/reactivity/). Represent a click with an event and a calculation that can fail with an effect.

## Respond to a selection

[event](/en/sdk/api/std/reactivity/#item-event) specifies the payload type. Here `selected` carries a product ID. The subscriber receives a borrowed value and the current scope. Running this example prints `42`.

<<< @/../examples/events.te{te}

After `unsubscribe()` this listener receives no more events. A new subscriber sees only future calls to `emit`. If another screen needs the most recent selection when it opens, keep the ID in a `store`.

## Keep the price after a failure

[effect](/en/sdk/api/std/reactivity/#item-effect) takes three type arguments. In `effect<int, int, string>` the first `int` is the quantity, the second is a price in minor currency units and `string` is a calculation error. The handler also receives an `EffectContext` with a cancellation signal and a scope.

<<< @/../examples/effect-call-test.te{te}

After the first call the price is 750. The second changes only the message. Notice `match &error`. The event owns the string, so [copy it](/en/book/ownership/) to keep it after the subscriber returns.

| Question | Source |
| --- | --- |
| Is any calculation running? | `pending.get()` |
| How many are running concurrently? | `inFlight.get()` |
| Which input produced a result? | `done` with `params` and `result` |
| How did one particular call finish? | Await the future from `call`. Distinguish `Failed`, `Cancelled` and `Unavailable` on error. |

In tests [runReady](/en/sdk/api/std/tasks/#item-runReady) advances ready tasks. The application runtime handles this for you. For network loading, refreshing and retries, see [query state](/en/sdk/state/query/).

## Connect an event to an effect

On `main`, [reaction](/en/sdk/api/std/reactivity/#item-reaction) connects a source to an action. Register both reactions for the lifetime of the owner. The final assertion shows that an event after `scope` exits no longer runs the calculation.

<<< @/../examples/main/event-reaction-test.te{te}

If two windows need separate carts, use [model scopes](/en/sdk/state/scopes/) to keep their data apart.
