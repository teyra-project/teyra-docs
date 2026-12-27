# Testing and tools

Put this check in `tests/prices-test.te`. `std/testing` supplies assertions, and a `test` block defines one case.

<<< @/../examples/prices-test.te{te}

~~~bash
teyra test tests
teyra test tests -t "discount"
teyra test tests --memory-check
~~~

## Formatter, linter, and editor

~~~bash
teyra fmt src/main.te
teyra fmt src/main.te --check
teyra lint src/main.te --max-line-length 100
~~~

The formatter applies spacing, line breaks, and indentation. The linter checks style rules, including the line length limit. Use `fmt --check` in CI to report formatting differences. The language server runs via `teyra lsp --stdio` and supplies editor completions, navigation, and diagnostics.

To keep a long value intact, place `// lint-ignore-next-line max-line-length -- reason` above it. Give a specific reason, such as “URL must match the external contract.”

## Index, dependencies, and LLVM IR

These commands accept a source file or project directory. `index` writes a module index for tools. `graph` shows dependencies between modules as Mermaid or JSON. `emit-ir` writes LLVM IR for the selected target.

~~~bash
teyra index src/main.te --all-targets -o symbols.json
teyra graph src/main.te --format mermaid -o modules.mmd
teyra emit-ir src/main.te -o program.ll
~~~

To check one target, pass `teyra check --target <name-or-triple>`. `teyra test --coverage` writes the coverage report to `.teyra/coverage/report.json`, and `teyra test --memory-check` checks for leaks and enforces no-allocation regions.

## From one example to a property

A single discount is easy to check. One successful calendar conversion says little about dates before 1970. State a property you can test. For any day number in a chosen range, converting it to a calendar date and back should reproduce the input.

<<< @/../examples/calendar-property-test.te{te}

Here `intGen` supplies days on both sides of the epoch. `property` takes a predicate and a way to print a failing input. If the predicate returns `false`, the library tries to simplify that sample. A fixed `seed` makes the run repeatable.

**Exercise.** Change the right side of the comparison to `i64(days) + i64(1)` and run the file. Compare the original and reduced counterexamples. Restore the equality and add a targeted [end-of-month test](/en/sdk/system/time/).

## What else to check

| Risk | Tool |
| --- | --- |
| The exported JSON changed shape | [Snapshots](/en/sdk/api/std/testing/snapshot/#item-expectJsonSnapshot) with sorted keys. Opt into updates for the first snapshot and return to comparison mode |
| A handler parsed a URL incorrectly | An [in-memory request](/en/sdk/api/std/testing/http/#item-mockRequest) and [app dispatch](/en/sdk/api/std/testing/http/#item-dispatchMockApp) |
| A large array gained an extra copy | [Array clone guard](/en/sdk/api/std/testing/#item-beginNoArrayClones) with `--memory-check` |
| An error left a partial state change | [Rollback and notification assertions](/en/sdk/state/reactivity/) |

[Assertions](/en/sdk/api/std/testing/) · [Generators](/en/sdk/api/std/testing/property/) · [Coverage](/en/sdk/api/std/testing/coverage/)
