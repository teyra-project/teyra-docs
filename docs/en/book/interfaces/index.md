# Interfaces and dyn

Strings and arrays have different representations, but both have a length. Describe exactly what a function needs from its argument. Then apply the same idea to two counters that advance by different amounts.

## 1. Ask only for a length

Save the program as `dynamic-interfaces.te` and run `teyra run dynamic-interfaces.te`.

<<< @/../examples/dynamic-interfaces.te{te}

The `Sized` interface requires one readable field, `length: int`. Strings and arrays satisfy this requirement structurally. You don't need a separate declaration linking them to `Sized`.

Variables of type `dyn Sized` can hold values of different concrete types. The parameter `value: &dyn Sized` borrows such a value. The `size` function sees the `length` field and returns an `int`. This interface gives it no way to ask for the first element or call a string method.

The program prints `5` and `3`. Pay attention to the units. Arrays count elements and strings count UTF-16 code units. Replace `"hello"` with `"😀"`. The first line becomes `2`. To measure visible characters in a string, use [`graphemeCount`](/en/sdk/api/std/text/#item-graphemeCount).

## 2. Choose where the type needs to be known

Imagine two admission counters. One counts people individually and the other counts pairs. Checking a goal only requires reading the count. Taking the next step requires a method that updates the counter itself.

<<< @/../examples/learn-interface-test.te{te}

Save the file as `learn-interface-test.te` and run `teyra test learn-interface-test.te`. Follow the type and owner through the test.

1. The concrete type of `sample` is `Single`. In `reached<T: Counter>` the compiler substitutes `Single` for `T` and checks the requirements of `Counter`. The `&T` reference lets the function read the count. The expression `9 >= 10` yields `false`.
2. The assignment `let counter: dyn Counter = sample` transfers the record to a new owner. Use `counter` from here on. Reading `sample.count` again after the move causes an error.
3. The function `step(value: &mut dyn Counter): int` has exclusive access. The first call runs `Single.advance` and returns 10.
4. The same variable receives a new `Pair` starting at 9. The next call runs `Pair.advance` and `step` returns 11. At run time the actual type determines which method to call.

The field `readonly count: int` grants read access through the interface. Even inside `step`, writing `value.count += 1` directly is forbidden. The method `advance(self: &mut Self)` can access the fields of its concrete type. Each implementation controls the size of a step.

| Goal | Approach |
| --- | --- |
| Write one function for several types known at the call site | A type parameter with the bound `T: Counter` |
| Require two sets of operations together | An intersection of interfaces `A & B` |
| Store a counter and change its concrete type at run time | An owned `dyn Counter` value |
| Read or update a stored counter | `&dyn Counter` to read, `&mut dyn Counter` to update |

## 3. Access a field on a concrete type

The two counters have identical fields. Even so, after the replacement `isType<Pair>(counter)` returns `true` and `tryView<Single>(counter)` returns an error. These operations check the exact type. This is useful when a message handler needs data outside the interface.

<<< @/../examples/native-type-query.te{te}

Run `teyra run native-type-query.te`. The empty `Message` interface can hold different messages. The `text` field belongs to `Notice`. First [`isType<Notice>`](/en/sdk/api/std/types/#item-isType) returns a `bool` and you see `true`. Then [`tryView<Notice>`](/en/sdk/api/std/types/#item-tryView) gives you a `Result<&Notice, string>`. In the `Ok` arm the reference `view` gives access to `text` and the program prints `Ready`.

If you need the data, you can match the result of `tryView` directly. Keep `message` in place until the last read through the reference. To get an owned value while preserving the source, see [`tryCast`](/en/sdk/api/std/types/#item-tryCast). To transfer ownership, use [`takeCast`](/en/sdk/api/std/types/#item-takeCast).

**Practice.** Replace `new Notice { text: "Ready" }` with the string `"Ready"`, keeping the variable type `dyn Message`. Check for `false` followed by `native type mismatch`. Restore the `Notice` construction. If every message needs a text representation, add a `summary(): string` method to the interface and implement it for `Notice`. The handler can then call `message.summary()`.

[References and lifetimes](/en/book/references/) · [Type operations](/en/sdk/api/std/types/) · [Handling errors](/en/book/errors/)
