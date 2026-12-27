# Model isolation

`std/reactivity` · Shared library.

Store declarations can live at module level. A `Scope` gives the model an independent set of values. `scoped(&scope, …)` selects the scope for reads and writes.

<<< @/../examples/scopes.te{te}

## Choose where to isolate state

Use a separate scope for a test, application instance, or independent user session. Call `dispose()` to run registered cleanup. Visual values such as themes belong in [UI context](/en/sdk/ui/theme/).
