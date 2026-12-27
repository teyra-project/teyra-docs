# Ownership and references

A reservation system needs to subtract stock, format the remaining quantity and finally retire the record. Before writing each function, decide what the caller should be able to do with the record after the function returns.

| Task | Parameter | What the caller keeps |
| --- | --- | --- |
| Describe the remaining stock | `stock: &Stock` | The same record. It cannot be changed or moved while the reader still needs it |
| Reserve items | `stock: &mut Stock` | The same record with a new quantity. Access during the update goes through one exclusive reference |
| Take the record when finished | `stock: &move Stock` | Only the return value. The previous value of `stock` has passed to the function |

## Follow one record through three calls

Save this file as `inventory.te`. The variable `keyboard` owns a `Stock` value. Each call can use the variable name directly. The corresponding parameter type determines how the argument is passed.

<<< @/../examples/inventory.te{te}

~~~bash
teyra run inventory.te --memory-check
~~~

~~~text
Reserved: 3
Keyboard: 9 left
Keyboard
~~~

1. `reserve` validates the quantity before writing to `stock.available`. The success result `Ok(3)` tells you how many items were reserved. The record itself holds the balance of `9`.
2. `remaining` returns an independent string. The same record can go to the next function.
3. `finish` receives the whole record even though it returns only the `name` field. If another report needs the name before the record is retired, read it earlier or give the reporting function an `&Stock`.

**Try a rejected reservation.** Change `3` to `13` in the call to `reserve`. The first line becomes `Not enough stock`. A quantity of `0` produces `Quantity must be positive`. In both cases the second line reads `Keyboard: 12 left`. The early return precedes the subtraction. A `Result<int, string>` does not roll back earlier writes.

**Try using a moved value.** Add `print(remaining(keyboard));` after `finish(keyboard)` and run `teyra check inventory.te`. The message `'keyboard' was moved and is no longer available` points to the second use. Move the read before `finish`.

## When the result still reads from the original object

A document preview needs access to the document itself. The field `borrows document: Document` stores a read-only reference. In the return clause `Preview borrows document`, the name `document` identifies the function parameter that supplies the reference in the result.

<<< @/../examples/borrows.te{te}

Save this program as `borrows.te` and run `teyra run borrows.te --memory-check`.

~~~text
Release notes
Published
~~~

Here `&draft` names the source explicitly. When `preview` returns, `view` still holds the reference. The assignment to `draft.title` can happen after the last read of `view.document.title`. Move the assignment above the first `print` and run `teyra check borrows.te`. The diagnostic `cannot change or move an owner while a reference remains in use` tells you to look for the next read through the reference.

For an independent snapshot, store an owned value. For example, [`clone`](/en/sdk/api/std/memory/#item-clone) on a string produces an independent value. Cloning a `Shared<T>` gives you another handle to the same object. See [ownership models](/en/book/memory/) for details.

## Two inputs, one source for the result

Compare a draft against a saved revision. The result needs a reference to the draft and a flag recording whether the revision numbers differed at comparison time. The function takes two reference parameters. When returning a record with a `borrows` field in this situation, name the source explicitly after the return type.

<<< @/../examples/borrow-source-test.te{te}

Save the file as `borrow-source-test.te` and run `teyra test borrow-source-test.te --memory-check`. One test should pass.

- `compare` reads revision numbers `2` and `1`. The `changed: bool` field gets `true`.
- You can change `saved.number` immediately. Setting it to `2` leaves the computed flag intact.
- The result's `current` field still refers to `draft`. Its title changes after the last read through `result`.

**Exercise.** Try two errors separately. Remove `borrows current` from the signature only. The compiler asks for an explicit source. Restore the signature, then change `current: current` to `current: previous` in the constructor. This time the source is declared, but the function body breaks the promise. Both diagnostics carry the code `mem.borrows-summary`.

When a result itself has type `&T`, the compiler can infer possible sources from the branches of the function. Next, [choose a reference from two fields](/en/book/references/) and see when you can edit each owner again. [Borrows in calls and tasks](/en/book/scoped-borrows/) covers storing a reference through a parameter and keeping one across an await.
