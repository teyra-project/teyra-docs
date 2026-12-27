# Macros and generated declarations

A function is enough to double a number. Use a macro when the syntax of the argument matters or when you want to declare a type and its methods together. We will see how expansion affects the number of calls, compiler diagnostics, and JSON decoding. The examples work in Preview 6 and `main`.

## 1. Count how often an argument runs

Save this test as `workshop-expansion-test.te`. Before running it, predict the value of `calls` after each operation.

<<< @/../examples/workshop-expansion-test.te{te}

~~~bash
teyra test workshop-expansion-test.te --memory-check
~~~

The function `next` takes an exclusive `&mut int` reference, increments the counter, and returns its new value. Both trials start at zero.

| Call | How the result is computed | Final `calls` |
| --- | --- | --- |
| `twice!(next(calls))` | Each use of `value` expands to `next(calls)`. The sum is `1 + 2 = 3` | `2` |
| `double(next(calls))` | The argument evaluates to `1` once. The function adds `1 + 1 = 2` | `1` |

The parameter `value: expr` accepts an expression fragment. It might contain a function call, a file read, or a [move](/en/book/memory/). Normal type and ownership checks apply after expansion. For exactly one evaluation, use a regular function or bind the result to a local variable before invoking the macro.

## 2. Define the accepted syntax

In a new file, `checked-macros.te`, compare the expression macro `apply` with the token rules of `choose`.

<<< @/../examples/checked-macros.te{te}

Run `teyra run checked-macros.te`. You should see three lines.

~~~text
42
yes
7
~~~

- `apply!(increment, 41)` expands to `increment(41)`. The function declaration supplies the parameter and return types.
- The first rule of `choose` requires the words `when`, `then`, and `otherwise`. The capture `$test:expr` receives `1 < 2`. On the right, `test` supplies the expression for [`match`](/en/book/patterns/). Execution selects the `true` branch.
- The call with `literal` matches the second rule. Its expansion is the expression `7`.

**Diagnose two errors.** First, replace `otherwise` with `else` only in the invocation. Running `teyra check checked-macros.te` reports `token rule does not match this input`. Restore the word and pass the string `"41"` to `apply!`. The syntax now matches, but checking the expanded code produces `expected int, found string`. Locate the macro definition and its invocation in the diagnostic.

## 3. Generate a struct and a method

Save this example in `generated-items.te`.

<<< @/../examples/generated-items.te{te}

Running `teyra run generated-items.te` prints `42`. The module-level invocation creates two declarations. The struct `Counter` has a `value: int` field initialized to `42`. The method `read(self: &Self): int` reads it by reference.

| Template parameter | Argument | Purpose |
| --- | --- | --- |
| `Name: ident` | `ident(Counter)` | Name of the struct and method receiver |
| `Payload: type` | `type(int)` | Field type and method return type |
| `initial: expr` | `42` | Field initializer |

Change the last two arguments to `type(string), "ready"`. The method now returns the string `ready`. Restore only the type `int` and check the file. The error `field default has an incompatible type` points to the incompatible initializer.

If only the payload type varies, consider a [generic struct](/en/book/programmable-types/). For a series of similar records with copying methods, `std/records` already provides [`record!`](/en/sdk/api/std/records/#item-record).

## 4. Connect a struct to JSON

For typed JSON, Teyra provides the `@derive(Schema)` attribute. In `schema-codecs.te`, the external name `display_name` maps to the field `name`.

<<< @/../examples/schema-codecs.te{te}

Running `teyra run schema-codecs.te` prints `Ada`. The call [`schemaOf<Profile>()`](/en/sdk/api/std/schema/#item-schemaOf) produces a `Schema<Profile>`. Its [`parse`](/en/sdk/api/std/schema/#item-Schema.parse) method returns `Result<Profile, SchemaError>`. The application receives a populated record or a reason for the failure.

Now define what happens when values are missing. Save the extended example separately as `workshop-schema-test.te` because it declares its own version of `Profile`.

<<< @/../examples/workshop-schema-test.te{te}

~~~bash
teyra test workshop-schema-test.te --memory-check
~~~

Both tests should pass. The `@optional` attribute allows the `note` key to be omitted, and its type `string | null` permits the resulting `null`. The field `visits` gets its explicit default of zero. A value for `name` is required. Given `{}`, the `MissingField` error points to `/display_name`, the key in the input data.

**Practice.** In the second test, replace the empty JSON object with `{"name":"Ada"}`, keeping the quotes escaped in the Teyra string. Expect `SchemaErrorKind.UnknownField` and the path `/name`. Use the [error fields](/en/sdk/api/std/schema/#item-SchemaError) and [result handling](/en/book/errors/) to respond in an application.

See [JSON and schemas](/en/sdk/system/json/) for the differences between omitted keys, explicit `null` values, and partial updates.
