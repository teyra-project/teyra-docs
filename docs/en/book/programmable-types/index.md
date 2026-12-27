# Generics and type computations

In the [chapter on records](/en/book/data/), `Box<T>` stored a value of a chosen type. Now we will express relationships between types. First, keep the length of an array in a function signature. Then derive a shipping label from a parcel and check that the internal note stays off the label.

## 1. Pass a length as a parameter

Save the code in `const-generics.te` and run `teyra run const-generics.te`.

<<< @/../examples/const-generics.te{te}

The function `length` has two compile-time parameters. `T` stands for the element type. The unsigned integer `const N: usize` gives the length. The argument `values: &T[N]` borrows the array for reading. Indexing starts at zero.

| Call | What the compiler knows | Result |
| --- | --- | --- |
| `length(channels)` | `int[3]` supplies `T = int` and `N = 3` | `3` of type `usize` |
| `first([4, 5])` | The literal contains two integers | `4` of type `int` |
| `first<int, 2>([6, 7])` | The caller supplies both parameters explicitly | `6` of type `int` |

Change the final call to `first<int, 3>([6, 7])`. Running `teyra check const-generics.te` reports `fixed array expects 3 elements, found 2`. Restore the original length.

Use `T[N]` when the size is part of the contract, as with three color channels. The function `first` reads element zero and assumes a nonempty input. If you only know how many elements you have after reading a file, use `T[]` and [handle the empty array](/en/book/patterns/).

## 2. Choose a type at compile time

Build a list of types in a separate file, `types-at-compile-time.te`. Run `teyra run types-at-compile-time.te`.

<<< @/../examples/types-at-compile-time.te{te}

The program prints three lines.

~~~text
42
Ada
true
~~~

- In `Choice<true, int, string>`, the condition selects `int`. If you only learn which case applies at runtime, consider [variants or a union](/en/book/data/).
- `TypeList<int>` describes a list of one type. `TypePush` appends `string`, giving `types[int, string]`. At index `1`, [`TypeAt`](/en/sdk/api/std/types/#item-TypeAt) returns the type `string`.
- `TypeEquals` checks exact type identity. With the flag set to `false`, the selected type is `string`. The function `flag` returns the resulting constant as a regular `bool` that you can print.

This list exists at compile time. To store actual values of different types together at runtime, use a [tuple](/en/sdk/api/std/tuples/).

## 3. Derive a label from parcel fields

A label should contain just the parcel ID and city. If you repeat their types by hand, it is easy to forget to update the label when the model changes. List the fields you want and check the resulting type alongside the values.

<<< @/../examples/workshop-projection-test.te{te}

~~~bash
teyra test workshop-projection-test.te --memory-check
~~~

| Expression | What the compiler derives |
| --- | --- |
| [`Field<Parcel, "city">`](/en/sdk/api/std/types/#item-Field) | The type of `city`, here `string` |
| [`Pick<Parcel, types["id", "city"]>`](/en/sdk/api/std/types/#item-Pick) | A record type with `id: int` and `city: string` |
| `typeof toLabel` | The function signature without a call |
| [`ReturnType<typeof toLabel>`](/en/sdk/api/std/types/#item-ReturnType) | The return type `Label` |
| `HasField<Label, "internalNote">` | `false`, because the field is absent |
| [`ParameterMode<typeof toLabel, 0>`](/en/sdk/api/std/types/#item-ParameterMode) | `"read"`, because the first parameter borrows with `&` |

`Pick` describes the result type. The body of `toLabel` builds the value by listing fields. The caller retains `parcel`. Try reading `label.internalNote` in place of `label.city` and run the test again. The compiler reports `unknown field` before the test runs. A misspelled field name in `Field` produces an `absent or private` diagnostic.

Use `Pick` to keep a fixed set of fields in a public view. To keep all accessible fields except a listed few, use [`Omit`](/en/sdk/api/std/types/#item-Omit). When extending the model, check which new fields will appear in the result.

## 4. Keep the field names and change the values

**Main only.** A stock record holds an `int` count for each product. A reorder list needs the same product names with a `bool` flag for each. Preview 6 lacks the `FieldValues` and `mapFields` exports.

<<< @/../examples/main/workshop-map-fields-test.te{te}

Run `teyra test workshop-map-fields-test.te --memory-check`. The type `FieldValues<Stock, bool>` describes the result. [`mapFields`](/en/sdk/api/std/types/#item-mapFields) calls `empty` with an `&int` for each field. The flags are `pens = true` and `notebooks = false`. The test also checks the original notebook count.

Here all fields are public and share one input type. If the fields have different types, write an explicit conversion like `toLabel` or provide matching methods for [`mapRecord`](/en/sdk/api/std/types/#item-mapRecord).

## Other questions about a type

| Goal | Operations |
| --- | --- |
| List the parameters of one function or inspect all overloads | [`ParameterTypes`](/en/sdk/api/std/types/#item-ParameterTypes) or [`OverloadSignatures`](/en/sdk/api/std/types/#item-OverloadSignatures) |
| Transform each type in a list or fold the list into one result | [`TypeMap`](/en/sdk/api/std/types/#item-TypeMap) or [`TypeReduce`](/en/sdk/api/std/types/#item-TypeReduce) |
| Obtain the allowed field names | [`KeyOf`](/en/sdk/api/std/types/#item-KeyOf) |
| Change which fields a [schema](/en/book/macros/) requires | [`Partial`](/en/sdk/api/std/types/#item-Partial) and [`Required`](/en/sdk/api/std/types/#item-Required). The underlying field types stay the same |
| Compare type descriptors at runtime | [`NativeType.sameType`](/en/sdk/api/std/types/#item-NativeType.sameType). The `identity()` string is for diagnostics |

**Practice.** Add `weight: int` to `Parcel` and supply a weight in the constructor. The test should still pass. Now include `"weight"` in the list for `Pick` and update `toLabel`. Check the weight and keep the assertion that `internalNote` is absent.

[All type operations](/en/sdk/api/std/types/) · [Function signatures](/en/book/functions/) · [Checking a dynamic value's type](/en/book/interfaces/)
