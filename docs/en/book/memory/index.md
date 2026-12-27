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

::: warning Choose the right version
Run the next example on `main` with the `take` fix. On `v0.106.0-preview.6`, the borrowing `match` immediately after extraction crashes this program. Use the second example below on that version.
:::

<<< @/../examples/main/take-owned-field.te{te}

### Keep the previous owner

If you want the `Owned<Entry>` itself, swap `null` into the slot with `replace`. Its result has the same type as the field. The first branch now matches `Owned<Entry>` where `take` produced `Entry`. In both cases the second `match` observes an empty field. This version was tested on both Preview and `main`.

<<< @/../examples/replace-owned-field.te{te}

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

## Releasing several resources

A file must close after its output stream even when flushing the last bytes fails. If the number of resources is known only at runtime, register cleanup with a [ResourceScope](/en/sdk/api/std/resource/#item-ResourceScope). This test uses labels in place of files to observe order and repeated closure precisely.

<<< @/../examples/resource-scope-test.te{te}

Cleanup runs in reverse order. The stream handler returns an error and file closure still runs. The first `close` reports the error. The next succeeds without rerunning either handler. The returned `removeFile` and `removeStream` functions can unregister a handler if responsibility has passed to another owner.

When the whole scope fits inside a function and cleanup can fail, [withScopeResult](/en/sdk/api/std/resource/#item-withScopeResult) combines the body and cleanup outcomes. If both fail, the body error takes precedence.

## Choosing storage by lifetime

| Requirement | Type | When handles expire |
| --- | --- | --- |
| Temporary blocks live for one iteration | [Arena](/en/sdk/api/std/mem/arena/#item-Arena) | A reset changes the epoch for all blocks |
| Objects come and go individually | [Pool](/en/sdk/api/std/mem/pool/#item-Pool) | Returning a slot retires its generation |
| Parts of a bounded buffer need checked access | [CheckedRegion](/en/sdk/api/std/mem/checked/#item-CheckedRegion) | `invalidate` revokes all earlier views |
| A budget limits size, alignment and live blocks | [FixedAllocator](/en/sdk/api/std/mem/alloc/#item-FixedAllocator) | `release` returns the table slot while the byte cursor stays put |

### Rewinding an arena

The next example uses the same byte range twice. A checkpoint stores the cursor position. After `reset` all previous block handles expire, even those allocated before the checkpoint. Comparing `offset()` alone is insufficient.

<<< @/../examples/arena-epoch-test.te{te}

The owner stays in `useArena` and `rewind` receives a borrow. The owner collects the result, closes the arena and then returns that result. A failure in `rewind` also goes through cleanup. `Arena.close` consumes the owner through `&move`.

### Recycling a slot

A capacity-one pool must reuse the same index for its next object. The test deliberately copies a handle to check rejection. The returned `alpha` now belongs to the caller. The old handle cannot retrieve the new `beta` object.

<<< @/../examples/pool-slot-test.te{te}

**Exercise.** Remove `clone` from `release(clone(first))`. The compiler will stop at the next use of the moved `first`. Restore the copy. Now the pool performs its generation check. These checks run at different stages.

In `main` independent `FixedAllocator.open` calls are distinct even with identical domain and token values. Copies of one allocator continue to share its storage. A `CheckedSlice.subslice` can have weaker alignment after an offset. For example, a one-byte shift from an 8-byte-aligned start guarantees only 1-byte alignment.
