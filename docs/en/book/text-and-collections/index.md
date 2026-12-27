# Text, numbers, and collections

Core types include `int`, fixed-width integers such as `i32` and `u8`, `usize` and `isize`, `float`, `f32`, `f64`, `bool`, and `string`. Use an explicit conversion such as `u8(value)`. Parentheses make complex expressions easier to follow. Integer arithmetic checks overflow, and atomic integer operations follow their width-specific contract.

## Strings and Unicode

Backtick templates interpolate expressions with `${expression}`. String lengths and indices count UTF-16 code units. Use `graphemeCount` from `std/text` to count visible characters. Use `utf8` for network bytes. Decoding validates the incoming bytes.

<<< @/../examples/unicode-text.te{te}

## Arrays, maps, and sets

`T[]` is a growable array, `T[N]` has a fixed length, and `[A, B]` holds slots of separate types. Arrays provide `map`, `filter`, and `reduce`, as well as in-place and copied sorting. Choose `Map<K, V>` and `Set<T>` for keyed lookup and membership. Check a collection's iteration contract before relying on its order in a data format.

<<< @/../examples/tasks.te{te}

[std/text API](/en/sdk/api/std/text/) · [std/maps API](/en/sdk/api/std/maps/) · [std/encoding API](/en/sdk/api/std/encoding/)
