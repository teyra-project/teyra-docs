# Patterns, narrowing, and destructuring

A background job has a progress percentage only while it's running. A series of measurements might have no last element. In both cases, first establish which data is available, then use it inside the matching branch.

## 1. Update the data in a variant

Save the program as `match-borrows.te` and run `teyra run match-borrows.te`.

<<< @/../examples/match-borrows.te{te}

`Job.Waiting` has no percentage yet. `Job.Running` holds a `Progress` record. The pattern `Job.Running(progress)` names that record for the duration of the arm. The start of the `match` determines how you can access it.

- `match &mut job` gives exclusive access. The update `progress.percent += 2` writes 42 into the original record.
- `match &job` reads the same job and prints `42`. The compiler rejects an attempt to change the percentage through this reference.
- `match job` matches by value and can transfer ownership of the payload. Use this form when you want the data and have finished with the original job.

Change the initial value to `Job.Waiting`. The empty block `{}` in the first arm leaves the state alone. The second `match` prints `waiting`.

## 2. Give fields local names

Save the following examples in separate files too. Run the first with `teyra run record-patterns.te`.

<<< @/../examples/record-patterns.te{te}

In `let { name: label, active } = account` the colon gives a field a new local name. The type of `label` is `string` and the type of `active` is `bool`. The `destructure` function prints `Ada` and `true`.

In the parameter `option: int | null` the colon introduces a type. Testing `option is int` rules out `null` in the body of the `if`. The compiler allows addition there, so `next(42)` prints `43`. Calling `next(null)` produces no extra line. Refining a type using a condition is called **narrowing**.

## 3. Read several positions

A tuple of type `[int, string, bool]` always has three values of those types. A fixed-length array `int[3]` also has three positions, all integers. The length of a dynamic array `int[]` may only be known at run time. Watch what happens when a program reads three positions from a two-element array.

<<< @/../examples/array-patterns.te{te}

Running `teyra run array-patterns.te` prints five lines.

| Output | Source |
| --- | --- |
| `10` and `20` | The `show` function received `Ok(10)` and `Ok(20)` |
| `2` | The `Err` arm prints `error.index`, the index of the missing third element |
| `42` and `true` | The gap between commas skips the second position of the tuple |

The `?` after `[first, second, missing]` gives each name its own `Result<int, BoundsError>`. A missing third element still leaves the first two available. Here `?` is part of the pattern. The [`?` operator after a call](/en/book/errors/) has a different job, returning an error from the function.

## 4. Compare the start and end of an array

Display the first two readings and look up the last one separately. Save the test as `learn-measurements-test.te`.

<<< @/../examples/learn-measurements-test.te{te}

~~~sh
teyra test learn-measurements-test.te
~~~

In `firstPair`, the pattern `[a, b]` requires **at least two** elements. The array `[9, 12, 0]` matches and produces `9 -> 12`. Only a one-element array reaches `[a]` because the earlier arm has handled every longer array. The pattern `[]` matches only an empty array. Swap the first two arms and run the test again. The compiler reports `unreachable match arm`.

Here `samples: int[]` is passed by value. The structural pattern for a dynamic array in this example requires `match samples`. To read the original array repeatedly, borrow it and call `at`, as `last` and `lastOr` do.

## 5. Choose an access method

| Expression | Result type for `int[]` | Missing element |
| --- | --- | --- |
| `samples[i]` | `int` | An out-of-bounds access at run time stops the program |
| `samples.at(-1)` in `last` | `Result<int, BoundsError>` | You can handle `Err` |
| `samples.at(-1)` in `lastOr` | `int` | An empty array has already returned the fallback |

With `at`, index `-1` counts from the end. After the early return in `lastOr`, the length is at least one. The compiler uses that guarantee to produce an `int` directly. Remove the length check and the result no longer matches the declared type. Zero at the end of the array is a real reading. Only missing data selects the fallback `-1`.

A similar rule applies to maps. Inside `if key in values`, calling [`values.get(key)`](/en/sdk/api/std/maps/#item-Map.get) on a `Map<string, int>` produces an `int`. Changing the collection or key can invalidate an earlier check. Repeat it before reading.

[BoundsError fields](/en/sdk/api/std/collections/#item-BoundsError) · [Ownership and references](/en/book/ownership/) · [Handling Result](/en/book/errors/)
