# JavaScript, Python and WebAssembly

Choose an engine by what needs to survive a call. A JavaScript calculation can start in a fresh process each time. An imported Python module can stay in memory throughout a batch.

## Get a result from Node

[`runIsolated`](/en/sdk/std/interop/node/#item-runIsolated) takes a Node executable, a working directory and a timeout of 1 to 600,000 ms. This mode works without `libnode`. The adapter expects module ABI 147. Check your Node installation with `node -p process.versions.modules`.

<<< @/../examples/providers/interop-node-test.te{te}

The application sends the string `"21"`. Node receives it in `process.argv[3]` because the first argument after the script name holds the result path. Assign a JSON-compatible value to `globalThis.__teyraResult`. The appended code writes it after the script finishes. Console output is available separately as `stdout` and `stderr`. Check both `status` and the shape of `result`.

The example creates a dedicated directory and resolves symlinks with `canonicalize`. The adapter resolves the path itself when `permissionModel: true`. It grants read and write access to the work directory and passes `--allow-ffi`. Use trusted code. A child process alone does not restrict the program's privileges.

**For an in-process library**, give `runEmbedded` an absolute path to a compatible `libnode`. Once the host enters `node::Start`, another start in that process is unavailable. Preparation errors such as a missing library allow a retry before the engine starts. Avoid `process.exit()` in embedded scripts because it terminates the application. If code retains a callback after returning, [pin the generation](/en/book/native/) until calls have stopped.

## Call a Python function

Supply the path to a CPython shared library. `engine.call` takes a module name, a function name and an array of positional arguments. With `n = 5` the example returns `Ok(120)`. A larger factorial can exceed the `i64` range.

<<< @/../examples/providers/interop-python.te{te}

`library` takes the path to the shared library. With a Homebrew Python installation on macOS, use the following command to find it. Pass the printed path as the first argument of `factorial`.

```sh
library="$(brew --prefix python@3)/Frameworks/Python.framework/Versions/Current/Python"
test -r "$library" && printf '%s\n' "$library"
```

This example opens an engine for one call. In a service, open one [`PythonEngine`](/en/sdk/std/interop/python/) and pass it to handlers by reference. Use `exec` followed by `callGlobal` for a function you define from source. `PythonValue` copies supported values across the boundary. Agree on a serialization format for more complex data such as nested dictionaries.

Shut down on the owner thread. Close subinterpreters and release generation pins first. `close` returns `false` while these are active. If `freeThreaded()` is true, serialize adapter calls in the host.

**Python extensions.** The [mod host](/sdk/runtime/extensions/) creates a subinterpreter for each Python extension. Two extensions may both define `transform` and keep independent state. The library must provide the subinterpreter API. If a load fails, its interpreter is released and the host can try again. Close each mod before calling `host.close()`. These interpreters still share a process and require trusted code.

## Execute a core WebAssembly module

[`wasmEngine`](/en/sdk/std/interop/engines/#item-wasmEngine) starts a separate Node process. Pass the module bytes and an exported function name. The import object is empty. The module below computes `2 × n + 1`. The first call should return 41. The second checks the low bit of a large integer.

The `i64` result travels through `BigInt` and an exact JSON number.

<<< @/../examples/main/providers/interop-wasm-test.te{te}

[`ModKind.Wasm`](/en/sdk/runtime/extensions/) uses the same path with the `evaluate` export. For `ModKind.Node`, `transform` receives a `number` for inputs in the safe integer range and a `bigint` outside it. Start with `BigInt(value)` to compute across the full range. Return a `bigint` or a safe integer `number`. Fractions and out-of-range results are rejected.

On macOS and Linux, pass the absolute compiler path to the mod host. For `9007199254740993`, `echoId` returns the original ID with `exact: true`. Setting `exact` to `false` attempts a lossy conversion and produces `Err`.

<<< @/../examples/main/providers/interop-mod.te{te}

## Inspect a component contract

[`parseWit`](/en/sdk/std/interop/wasm/#item-parseWit) lets you inspect the package and its interface. Component execution is unavailable in this version. Check `componentRuntimeAvailable` before loading extensions that require the component model.

<<< @/../examples/interop-wit-test.te{te}

See [engine adapters](/en/sdk/std/interop/engines/) for more options. `v8Engine` uses `vm` in Node. `openJavaScriptCore` and `openQuickJs` load the specified shared libraries. Use `engineProbe` to check for the library and expected entry points first.
