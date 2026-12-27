# Stores and derived values

`std/reactivity` · Shared library.

`store(initial)` holds source state. `computed` derives a value and tracks store reads in its callback. `get()` returns a snapshot, and `update` modifies the value in place through a reference.

<<< @/../examples/cart.te{te}

## Share models across views

Keep shared application data in stores. Desktop and mobile views can read the same data while managing their own focus and layout. Keep derived calculations in computed values and use [effects](/en/sdk/state/events/) for I/O.

Use `Store.inspect` or `Signal.inspect` when a short borrowed read is enough for a large value.
