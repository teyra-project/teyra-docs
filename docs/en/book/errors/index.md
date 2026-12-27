# Errors and control flow

`Result<T, E>` contains either `Ok(value)` or `Err(error)`. At application boundaries, handle both cases with `match`. In a function returning a compatible `Result`, `?` extracts a successful value or returns the error to the caller.

<<< @/../examples/config.te{te}

## A simple condition

In `isEnabled ? "on" : "off"`, only the selected branch runs. Use an `if` block for actions and early returns. Use `??` to supply a fallback for a nullable value.

Pass `{"port":0}` and then `{"port":"bad"}` to `loadConfig`. Range and type errors flow through the same result handled by `main`.

## Nullable chains

`profile?.display` reads the field when the profile exists. `??` supplies a fallback for `null`, and `??=` writes a value only if the mutable variable still contains `null`.

<<< @/../examples/nullable-flow.te{te}
