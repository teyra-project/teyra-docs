# Moves, boxes, and shared ownership

Passing an owned value can move it. Numeric and boolean scalars are convenient by-value parameters. To read or update a composite object in place, use `&T` or `&mut T`. Use `&move T` to explicitly consume an argument. `clone` makes an independent copy of a value or another handle to the same object for `Shared<T>`.

## Owned boxes and handles

`owned(value)` moves a value into a single-owner `Owned<T>`. Use `ownedRef` and `ownedRefMut` for references to its contents. `into` consumes the box and takes its contents. `replace(slot, next)` installs the new value and returns the old one.

`share` creates a `Shared<T>`. `read` and `write` scope access to their calls. `downgrade` creates an observing `Weak<T>`, and `upgrade` returns a strong handle while the object still has an owner.

<<< @/../examples/memory-handles.te{te}

## Field roles

A regular field gets its role from its type. The explicit `owns`, `borrow`, `borrow mut`, `borrows`, `shared`, and `weak` modifiers let declarations state a checked intent. For example, `borrow label: &string` asserts an already explicit reference type, and `borrows label: string` creates a read-only reference field. Use a weak back edge in cyclic graphs so strong handles control lifetime.

<<< @/../examples/owned-fields.te{te}

## Taking ownership from a field

`take` accepts a mutable `Owned<T> | null` place, returns its payload as `T | null`, and writes `null` back to the field. You can borrow the field immediately to check it. This example prints `42` followed by `cleared`.

<<< @/../examples/take-owned-field.te{te}

This example requires a compiler build with the `take` fix. In `v0.106.0-preview.6`, the borrowing `match` after extraction could crash the program.

## Cleanup and captures

`defer` runs when control leaves its scope. Multiple handlers run in reverse registration order. An ordinary closure can take a snapshot of a value, so local reassignment and shared-state updates can have different observable effects.

<<< @/../examples/defer-captures.te{te}

## Explicit close

`@cycle(close = closeSession)` associates a type with a close function that consumes its owned argument using `&move`. The compiler checks that a local instance is closed exactly once. Use `defer` to register the call.

<<< @/../examples/cycle-close.te{te}

## Low-level primitives

`Atomic<T>` from `std/mem/atomic` supports boolean and integer scalars on hosted native targets. Each operation takes a memory order. Here `fetchAdd` returns the previous counter value and `load` reads the new value.

<<< @/../examples/atomic-counter.te{te}

- [Atomics](/en/sdk/api/std/mem/atomic/)
- [Allocators](/en/sdk/api/std/mem/alloc/) and [arenas](/en/sdk/api/std/mem/arena/)
- [Checked memory regions](/en/sdk/api/std/mem/checked/)
- [Pools with generation-tracked handles](/en/sdk/api/std/mem/pool/)
- [Pinned storage](/en/sdk/api/std/mem/pin/) and [shared ownership](/en/sdk/api/std/mem/shared/)

[std/memory API](/en/sdk/api/std/memory/) · [Reactive model scopes](/en/sdk/state/scopes/)
