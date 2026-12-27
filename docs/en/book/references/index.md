# References and storage locations

One record can contain several independent storage locations. For example, you can use two references to add the second number in a pair to the first. Before the call, identify the exact locations that need access and the last use of each reference.

| Notation | Meaning |
| --- | --- |
| `&value` | A read-only reference to a variable, field or array element |
| `&mut value` | An exclusive reference to mutable storage |
| `&T[]` | A reference to an entire array |
| `(&T)[]` | An array of references to individual values |

A reference that you intend to use later needs a source with its own storage. If an expression creates a temporary object, bind it to a local variable before borrowing it.

## Two fields of one record

Save this example as `reference-places.te`.

<<< @/../examples/reference-places.te{te}

~~~bash
teyra run reference-places.te --memory-check
~~~

~~~text
17
20
4
~~~

- The first parameter of `add` is an exclusive reference and the second is read-only. They point at different fields, so `pair.first` changes from `10` to `15`.
- In `const loan: &mut int`, the reference binding is constant. You can write through the reference, so `loan += 2` changes the field itself to `17`. After `print(loan)`, the field is accessible again through `pair.first` and the assignment sets it to `20`.
- In `values.push(values.length)`, the compiler first reserves the mutable location for the call. Evaluating the argument reads the old length of `3`. Exclusive access takes effect on entry to `push`. The program appends another three, bringing the length to `4`.

Try each edit separately and run `teyra check reference-places.te` after each one.

| Edit | Why it fails | How to fix it |
| --- | --- | --- |
| Call `add(pair.first, pair.first)` | Both references point at the same field in one call. The message starts with `call arguments contain conflicting borrows` | To double the number, first save its value in a separate variable and use that as the second argument |
| Insert `print(pair.first);` before `print(loan);` | Reading through the owner overlaps the exclusive borrow | Read through `loan` or access the field after the last use of the reference |

## A result with two possible sources

The function `title` returns `&string`. The reference may point at a field in either profile. The compiler sees both return paths.

<<< @/../examples/reference-results.te{te}

Run `teyra run reference-results.te --memory-check`. Passing `true` makes the first line read `Anna`. After reading `name` you can edit the profile. The second line reads `Ann`.

**Test the boundary.** Move the assignment to `anna.name` above `print(name)`. Then put it back, change `const sam` to `let sam` and insert `sam.name = "Samuel";` before `print(name)`. In both versions `teyra check reference-results.te` rejects the write. Even with `true` as the argument, the caller must account for both possible sources of the result.

If the result always comes from one parameter, you can name it in a `borrows` clause after the return type. The [ownership chapter](/en/book/ownership/) used this for a record containing a borrowed field. A reference to an object local to the function cannot outlive that object.

## Where the parentheses go

Save this file as `borrow-array-test.te` and run `teyra test borrow-array-test.te --memory-check`.

<<< @/../examples/borrow-array-test.te{te}

The single source for `list` is the whole array `values`. The function `first` reads its initial element. The two sources for `refs` are `left` and `right`. The parentheses in `(&int)[]` put the reference inside the element type. This is useful when values already live in separate places.

## An array window and its bounds

[`span`](/en/sdk/api/std/views/#item-span) creates a `Span<T>` to read a range without copying elements. The start is inclusive and the end is exclusive. In the array `[10, 20, 30, 40]`, the window from `1` to `3` contains `20` and `30`. Its own indices start at zero.

<<< @/../examples/array-slices.te{te}

The command `teyra run array-slices.te --memory-check` prints `2` followed by `20`. The [`at`](/en/sdk/api/std/views/#item-Span.at) method returns `T | null`. A valid index calls `clone` on the selected element. An out-of-range index produces `null`, which explains the two arms of `match`.

## Edit, copy or keep a range

Save these three tests in `borrow-window-test.te` and run `teyra test borrow-window-test.te --memory-check`.

<<< @/../examples/borrow-window-test.te{te}

1. A negative bound counts from the end of the array. For length `4`, an end of `-1` becomes `3`. The call `part.at(-1)` counts from the end of the window itself and returns `30`. Bounds outside the array are clamped to the nearest edge. An end before the start produces an empty window.
2. [`mutSpan`](/en/sdk/api/std/views/#item-mutSpan) gives exclusive access through a `MutSpan<int>`. Calling [`set(0, 25)`](/en/sdk/api/std/views/#item-MutSpan.set) updates `data[1]` and returns `true`. Index `2` is outside the window, so the next write returns `false`. The [`toArray()`](/en/sdk/api/std/views/#item-MutSpan.toArray) method copies the elements into a new array. The snapshot still holds `[25, 30]` when the owner contains `[10, 26, 30, 40, 50]`.
3. The range returned by `middle` has to outlive the local binding. [`memory(data)`](/en/sdk/api/std/views/#item-memory) takes the array via `&move`. The result of [`slice`](/en/sdk/api/std/views/#item-Memory.slice) holds a handle to shared storage. Even a narrow range keeps the entire source array alive. To keep a separate copy of a small part, use `toArray()`.

**Exercise.** Move `data.push(50)` above `part.toArray()` in the second test. Access through `data` is blocked while `part` is still needed. Restore that line, then try reading `data.length` after `memory(data)` in the third example. This time the array has moved. Use `all.length()` to get its length.

[Keeping references in fields and tasks](/en/book/scoped-borrows/) · [All range operations](/en/sdk/api/std/views/)
