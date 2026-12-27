# Patterns, narrowing, and destructuring

`match` handles enum variants, `Result`, union members, `null`, and structural patterns. In an expression, it checks coverage and result types. An owned pattern can move a payload. `match &value` gives shared read access, while `match &mut value` allows in-place edits to a matched payload.

<<< @/../examples/match-borrows.te{te}

## Records, arrays, and tuples

Record destructuring can select and rename fields. Tuples and fixed-length arrays have known slot counts and types. On a dynamic array, `let [a, b]? = values` binds a separate `Result` for each slot.

<<< @/../examples/array-patterns.te{te}

## Flow facts

An `is` test, a null check, a named predicate, or a proven index range can narrow a value within a branch. Writing to the original value can invalidate a saved fact. A `key in map` test establishes key presence for that map.

<<< @/../examples/record-patterns.te{te}

For an arbitrary index, `array.at(index)` returns `Result<T, BoundsError>`. A proven index lets the compiler return `T` directly. Index `-1` in `at` selects the last element. Bracket indexing checks bounds and traps on an invalid index.

[std/collections API](/en/sdk/api/std/collections/)
