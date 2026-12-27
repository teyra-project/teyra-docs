# Errors and control flow

When a name is missing, the screen can display `Guest`. When a user supplies an invalid port, they need to know what to fix. The result type preserves that distinction until the program decides what to do.

- A `bool` answers a yes-or-no question. Use `if` for an action or early return. To choose a value, use an expression like `enabled ? "on" : "off"`. Only the selected branch runs.
- `string | null` describes an optional name. The value `null` represents absence.
- `Result<int, PortError>` holds a validated number in `Ok` or a reason for failure in `Err`. The caller can display different messages for different errors.

## 1. Use a fallback for missing data

Save the program as `nullable-flow.te` and run `teyra run nullable-flow.te`.

<<< @/../examples/nullable-flow.te{te}

The program prints two lines, `Ada` and `Guest`. The first name came from the profile. The second call has no profile at all. Follow the operations in order.

| Operation | Effect |
| --- | --- |
| `name ??= "Ada"` | Writes the string to the mutable variable if it holds `null` |
| `profile?.display` | Reads the field if the profile exists. Produces `null` if the profile is missing |
| `profile?.display ?? "Guest"` | Chooses the fallback string if the profile or the field is absent |

The result of `title` is always a `string`. Remove the line `name ??= "Ada";`. An existing profile with a `null` field and an absent profile now both produce `Guest`. That's a deliberate choice for a heading. When editing a profile, these cases may require different actions.

## 2. Check when a fallback runs

An empty string `""` is an ordinary `string` value. Let's check whether the fallback function runs when a name is present and how many calls it makes after we clear the name.

<<< @/../examples/learn-defaults-test.te{te}

Run `teyra test learn-defaults-test.te`. The parameter `calls: &mut int` lets `guest` increment the counter in the test. While the name is `""`, both `??` and `??=` skip their right operand. After `name = null` the first assignment calls `guest` and the second already sees `"Guest"`. The total is one call.

The `??` operation returns the chosen value and leaves the variable unchanged. The `??=` operation stores it in the variable. After assigning a string, the compiler knows that `name` has a value. If you write `name ?? "missing"` at the end, the compiler points out that the left operand is already a `string`.

## 3. Pass a reason for failure to the caller

Our sample application reserves port 9000 for diagnostics. It accepts all other ports from 1 through 65535. Write three functions. The first checks the number, the second formats the address, and the third chooses a message for the user. Save them as `learn-ports-test.te`.

<<< @/../examples/learn-ports-test.te{te}

~~~sh
teyra test learn-ports-test.te
~~~

Look at `const valid = checkedPort(port)?;` in `endpoint`. The type of the expression before `?` is `Result<int, PortError>`. There are two paths.

1. For `1`, the function `checkedPort` returns `Ok(1)`. The variable `valid` receives an `int`. The next line builds `Ok("localhost:1")`.
2. For `0`, the result is `Err(PortError.OutOfRange(0))`. The `?` operator immediately returns the error from `endpoint`. The program skips address formatting. The same path carries `PortError.Reserved` for 9000.

The success type changed from `int` to `string`. The error type stayed `PortError`. The first `match` in `display` separates success from failure, and the second inspects the reason. That's how the message preserves the original number for an out-of-range port.

**Test the role of `?`.** Remove it after `checkedPort(port)` and run the test. Now `valid` holds the whole `Result` and the template string cannot interpolate it as a number. Put `?` back. Add `|| port == 9001` to the reservation condition and check both reserved ports.

## 4. Read a setting from JSON

With a configuration file, first check that the field contains an integer. Only the general range check applies here. The reservation of port 9000 belonged to the previous application. Save this standalone example as `config.te` and run `teyra run config.te`.

<<< @/../examples/config.te{te}

[`parse`](/en/sdk/api/std/json/#item-parse) returns `Result<Json, string>`. You can propagate a syntax error directly with `?` because `loadConfig` returns `Result<Config, string>`. The error type of [`Json.get`](/en/sdk/api/std/json/#item-Json.get) and [`Json.asInt`](/en/sdk/api/std/json/#item-Json.asInt) is different, `JsonAccessError`. An explicit `match` lets you supply a default for a missing key and convert the remaining errors into strings.

Try the following string literals one at a time in the call to `loadConfig`.

| Argument in Teyra source | Output |
| --- | --- |
| `"{\"port\":9000}"` | `127.0.0.1:9000` |
| `"{}"` | `127.0.0.1:8080` |
| `"{\"port\":0}"` | `Invalid server port` |
| `"{\"port\":\"bad\"}"` | `Port must be an integer` |
| `"{\"port\":null}"` | `Port must be an integer` |
| `"[]"` | `Config must be an object` |

Only `MissingKey` selects 8080. When the key is present and holds `null`, the program tries to read its value as an integer and reports an error. In the `Ok` arm [`toString`](/en/sdk/api/std/text/#item-toString) converts the port number to text for the address. Both arms in `main` print text. For a utility called from a script, it also helps to distinguish success from failure through the [exit code](/en/book/cli/).

[JSON and schemas](/en/sdk/system/json/) · [Result operations](/en/sdk/api/std/results/) · [Modules and assets](/en/book/modules/)
