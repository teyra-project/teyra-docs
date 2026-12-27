# Text, numbers, and collections

Core types include `int`, fixed-width integers such as `i32` and `u8`, `usize` and `isize`, `float`, `f32`, `f64`, `bool`, and `string`. Use an explicit conversion such as `u8(value)`. Parentheses make complex expressions easier to follow. Integer arithmetic checks overflow, and atomic integer operations follow their width-specific contract.

## Strings and Unicode

Backtick templates interpolate expressions with `${expression}`. String lengths and indices count UTF-16 code units. Use `graphemeCount` from `std/text` to count visible characters. Use `utf8` for network bytes. If you only need the size, use [utf8Length](/en/sdk/api/std/text/#item-utf8Length) on `main`. For example, `utf8Length("xя日🎯")` returns `Ok(10)`. The same four characters have a `length` of 5. In the [widget example](/en/sdk/system/widgets/) this distinction determines whether the data fits in the shared container. Decoding validates the incoming bytes.

<<< @/../examples/unicode-text.te{te}

## Arrays, maps, and sets

`T[]` is a growable array, `T[N]` has a fixed length, and `[A, B]` holds slots of separate types. Arrays provide `map`, `filter`, and `reduce`, as well as in-place and copied sorting. Choose `Map<K, V>` and `Set<T>` for keyed lookup and membership. Check a collection's iteration contract before relying on its order in a data format.

<<< @/../examples/tasks.te{te}

[std/text API](/en/sdk/api/std/text/) · [std/maps API](/en/sdk/api/std/maps/) · [std/encoding API](/en/sdk/api/std/encoding/)

## Delete one character before the cursor

Predict the length of a string made of `e`, a separate acute accent, and one emoji. It takes four code units to store the two visible graphemes. With the cursor at the end, delete the interval between the last two boundaries. This leaves the entire accented letter intact.

<<< @/../examples/text-boundaries-test.te{te}

The boundaries `[0, 2, 4]` describe the original string. Normalization combines `e` and the accent into `é`. Recompute offsets for the new string even if it looks identical. For a search index, keep the normalized key separate from the original label.

## Rearrange a date

A report needs the day before the year. This expression captures three groups of digits. `replaceTemplate` expands the group numbers in its template. `replace` inserts literal text, which is useful when users supply the replacement and it might contain a dollar sign.

<<< @/../examples/regex-groups-test.te{te}

The replacement changes how a date looks. Use a [calendar](/en/sdk/system/time/) to validate the day of the month. The last assertion shows another boundary. A matcher with a limit of four UTF-16 units reports an error on a longer input. A search box should distinguish this error from a successful search with no matches.

**Exercise.** Change the first string to `"A🚲B"`. Write down the length and all four boundaries before running the test. Then allow the second test to process ten units and check for a successful match.

[Grapheme boundaries](/en/sdk/api/std/text/unicode/grapheme/) · [Regular expressions](/en/sdk/api/std/regex/)
