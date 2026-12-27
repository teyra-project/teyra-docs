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
