# Model isolation

`std/reactivity` · Shared library.

Store declarations can live at module level. A `Scope` gives the model an independent set of values. `scoped(&scope, …)` selects the scope for reads and writes.

<<< @/../examples/scopes.te{te}

## Choose where to isolate state

Use a separate scope for a test, application instance, or independent user session. Call `dispose()` to run registered cleanup. Visual values such as themes belong in [UI context](/en/sdk/ui/theme/).

## Data and lifetime

`createScope()` returns a data scope you can retain and enter again. `scoped` selects it for a call. To update the first window from a deferred callback, retain the window's scope and run the write inside `scoped`. Call `dispose` when the window closes.

Lowercase [scope](/en/sdk/api/std/reactivity/#item-scope) serves a different purpose. It provides a temporary `Owner` and releases its resources as the block exits. This is useful for a [group of reactions](/en/sdk/state/events/).

## Detach a cleanup action

[Scope.onCleanup](/en/sdk/api/std/reactivity/#item-Scope.onCleanup) returns a function that removes the registration. The two operations on a shared counter here stand in for closing two resources.

<<< @/../examples/scope-cleanup-test.te{te}

Calling `detach()` leaves the count at two. The caller takes responsibility for the first resource. Disposing the scope runs only the second action. Disposing again leaves the count unchanged.

A server request or test is a good boundary for a separate scope. Avoid keeping a global snapshot taken with `get()` in one scope. Declare the store once and read it inside the intended scope.
