# Signatures, methods, and operators

A route has two legs of 20 and 18 metres. Add their lengths, allow four extra metres for a detour, and prepare labels for a report. First we'll put the unit of measurement in a `Distance` type. Then we'll let the caller decide which units to display for each leg.

## 1. Trace types from arguments to results

Save the program as `functions-and-operators.te` and run `teyra run functions-and-operators.te`.

<<< @/../examples/functions-and-operators.te{te}

The program prints three lines.

~~~text
42
number!
ready
~~~

A signature tells you which arguments a function accepts and what you can do with its result. Here the distinction between a `Distance` and a plain `int` matters.

| Expression | Result | What runs |
| --- | --- | --- |
| Sum of two `Distance` values | A `Distance` whose `metres` field is 38 | `operator +` |
| `route.withBonus(4)` | The `int` value 42 | An instance method |
| `label(1)` | The `string` value `"number"` | The `int` overload |
| `caption(name: label(1))` | The `string` value `"number!"` | A function with a default argument |
| `label("ready")` | The `string` value `"ready"` | The `string` overload |

Try removing the `: string` right after the closing parenthesis in the declaration of `caption`. For this internal function, the compiler infers the result from `name + suffix`. Now put `export` before `fn caption` and run `teyra check functions-and-operators.te`. The compiler requires an explicit result type for this public function. Restore `: string` so callers in other modules can see the whole contract.

## 2. Find out what a method changes

Declare the method outside the struct with `fn Distance.withBonus(...)`. Inside it, `Self` means `Distance`. The dot call supplies `route` as the first parameter, `self: &Self`. This gives read access. Add `print(route.metres);` after the first line of output and verify that the record still contains 38. Updating it in place would require `self: &mut Self` and a mutable variable on the caller's side.

The `+` operator takes two `&Distance` parameters and constructs a new `Distance`. You can add another distance to the result. There is no matching overload for `route + 4` here. The `withBonus` method explicitly takes extra metres as an `int`.

## 3. Select an overload and fill in arguments

Restore the original program. Both `label` functions share a name. The compiler distinguishes them by argument type. Change `label(1)` to `label(true)` and run `teyra check functions-and-operators.te`. The diagnostic `no overload of 'label' matches these arguments` lists both signatures. They have the same result type, `string`, but neither takes a `bool`.

Restore the numeric argument. In `caption` the required parameter `name` comes first, followed by `suffix` with a default. When you omit an argument, its default is evaluated at the call. When mixing positional and named arguments, give the positional ones first.

Try `caption(name: label(1), suffix: "?")`. The second line becomes `number?`. Writing `caption(label(1), suffix: "?")` gives the same result. Overloads work well when the argument type determines the operation. When the choice depends on a user's preference, pass the formatting function as a parameter.

## 4. Pass a function as a value

Save the test as `learn-callbacks-test.te`. It displays the same legs in metres and centimetres.

<<< @/../examples/learn-callbacks-test.te{te}

~~~sh
teyra test learn-callbacks-test.te
~~~

The type `fn(int): string` describes a function that takes one integer and returns a string. The annotation on `metres` supplies the type of `n` in `n => …`. The parameter `show: &fn(int): string` borrows the function. The body of `route` calls it twice. In the final assertion the caller uses `metres` again.

Both functions read the surrounding variable `unit`. A function that captures its surroundings is called a closure. Each closure remembers the value at creation time. For `metres` that's `"m"`, and for `centimetres` it's `"cm"`. The first assertion therefore receives `20 m + 18 m` even though the variable has changed by the time of the call. The second formatter also multiplies each length by 100.

**Practice.** In the first file, have `withBonus` return a new `Distance` in place of the `int`. Change its result type, construct the record with `new`, and read its `metres` field when printing. Can you now add another `Distance` to the result?

[Parameter modes](/en/book/ownership/) · [Generics and type computations](/en/book/programmable-types/) · [Interfaces](/en/book/interfaces/)
