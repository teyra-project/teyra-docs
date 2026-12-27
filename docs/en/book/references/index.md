# References and storage locations

`&value` borrows existing storage. `&mut value` gives exclusive access to mutable storage. A local binding, field, or array element can supply that storage. Bind a temporary to a local owner before borrowing it.

## Live borrows

The compiler finds a reference's last use across branches and loops. A live read-only borrow protects its owner from mutation and moves. An exclusive borrow also prevents overlapping access through a different path. Different fields of a record can be borrowed independently.

<<< @/../examples/reference-places.te{te}

A call with an `&mut` parameter reserves the place and activates exclusive access when the call begins. This lets `values.push(values.length)` read the old length while evaluating arguments. Mutating the array during argument evaluation would conflict with the reservation.

## Stored references and their origins

`&T[]` borrows a whole array. `(&T)[]` is an array whose elements are themselves references. A `name: &string` field stores a reference explicitly. A `borrows name: string` field borrows from the source provided when you construct the record. In both cases the storage must outlive the last use.

<<< @/../examples/reference-results.te{te}

The compiler ties the result of `title` to the input parameters. Mutation of `anna` after the last read is allowed. Add `borrows parameter` after the result type to declare a single permitted source. A result with a hidden `borrows` field and multiple input references requires that annotation. A reference to a callee-local owner cannot escape.

## Slices and references to elements

Pass a `Span<T>` for a readable window or a `MutSpan<T>` for a mutable one. Both refer to the original array. Do operations that can replace its storage after the last access through the view.

<<< @/../examples/array-slices.te{te}

[std/views API](/en/sdk/api/std/views/) · [std/memory API](/en/sdk/api/std/memory/)
