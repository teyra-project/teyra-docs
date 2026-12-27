# Ownership and references

An owner determines the lifetime of a value. When other code only needs to inspect or modify that value, pass a reference with the appropriate access.

| Parameter mode | What the function may do |
| --- | --- |
| `&T` | Read the owner's existing data |
| `&mut T` | Modify data through an exclusive reference |
| `&move T` | Take the value and end use of the previous binding |

<<< @/../examples/inventory.te{te}

`reserve` updates stock in place. `remaining` reads the same record. `finish` consumes the record and returns its name.

## Borrowed fields and return sources

A field declared as `borrows document: Document` stores a read-only reference to an existing `Document`. When you construct a `Preview`, the compiler infers the owner from the value you supply. The `borrows document` clause after the return type ties references in the returned `Preview` to the `document` parameter.

<<< @/../examples/borrows.te{te}

The borrow ends after the last read through `view`, so you can change `draft.title`. Move the assignment before that read. `teyra check` rejects changes to the owner while the reference is still in use.

When a function returns a record that has a `borrows` field and accepts multiple `&T` or `&mut T` parameters, name the source parameter explicitly. For a direct `&T` result, the compiler can infer the source from the body. You can use an explicit contract there too.

~~~te
fn title(document: &Document): &string borrows document => document.title;
~~~

The compiler rejects a reference to a local that would outlive its owner. A `borrows document` clause also rejects a borrow from another parameter. Use `borrows document: Document | null` for an optional borrowed field.

## Try the diagnostic

Add `print(remaining(keyboard));` after `finish(keyboard)` and run `teyra check`. Restore the order so the read precedes the ownership transfer.

If the compiler asks for stored source data, bind the temporary to a local owner before borrowing it. Use `clone` from `std/memory` when you need an independent copy. Copies have a cost, particularly for arrays, strings, and trees.

## Continue

[Storage and reference origins](/en/book/references/) · [Moves and handles](/en/book/memory/) · [Borrows in tasks](/en/book/scoped-borrows/)
