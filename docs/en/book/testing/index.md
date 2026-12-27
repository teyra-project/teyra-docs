# Testing and tools

Start in an empty directory with no `project.json` and create `tests` and `src` inside it. Run all commands from that directory. We'll test a price calculation and a calendar conversion, then use a separate program in `src` to explore formatting, ownership and code navigation.

~~~text
tests/prices-test.te
tests/calendar-property-test.te
src/main.te
~~~

## From one price to a calendar property

Save the first file as `tests/prices-test.te`. The price and discount are integers in the same units. The name of the `test` block describes the expected behavior. We'll use it later to select this test from the pair.

<<< @/../examples/prices-test.te{te}

The [`expect`](/en/sdk/api/std/testing/#item-expect) call takes the result of `discounted` and creates an `Expectation<int>`. Its [`toBe`](/en/sdk/api/std/testing/#item-Expectation.toBe) method compares that value with `1000`. This pins down one specific calculation. For a calendar, it helps to check a single rule over many inputs, including dates before 1970.

Save the next file as `tests/calendar-property-test.te`. Converting a day number to a date and back should return the original number.

<<< @/../examples/calendar-property-test.te{te}

1. [`intGen`](/en/sdk/api/std/testing/property/#item-intGen) returns a `Result<Gen<int>, string>`. The `?` operator extracts the generator. Its range includes both `-50000` and `50000`.
2. The function `roundTrip` takes an `&int` and returns a `bool`. A failed date conversion returns `false`. The success arm compares two `i64` values.
3. [`property<int>`](/en/sdk/api/std/testing/property/#item-property) pairs the predicate with a function to print a failing input. [`expectProperty`](/en/sdk/api/std/testing/property/#item-expectProperty) runs up to `128` iterations with `seed = 47`. The report counts this as one check in one test.

## Run both tests and select one

~~~bash
teyra test tests --memory-check --jobs 1 --report-json tests.json
teyra test tests -t "discount" --report-json discount.json
~~~

The first command runs the files one at a time and enables memory checks, including leak detection. The second selects by part of the **test title**. The word `discount` appears in `discount reduces the total` even though the filename is `prices-test.te`.

Inspect `summary` in both reports. These fields let you check the result regardless of the terminal language and build time.

| Field | `tests.json` | `discount.json` |
| --- | ---: | ---: |
| `file_count` | 2 | 2 |
| `no_tests_selected_file_count` | 0 | 1 |
| `passed_test_count` | 2 | 1 |
| `failed_test_count` | 0 | 0 |
| `filtered_test_count` | 0 | 1 |

Look for `title`, `status` and `checks` in `files[].tests[]`. Each passing test in the first report has `checks` set to `1`. The second run filters out the calendar test.

### Produce a repeatable counterexample

Change the right side of the comparison in `roundTrip` to `i64(days) + i64(1)` and run the file on its own.

~~~bash
teyra test tests/calendar-property-test.te
~~~

The command exits with status `1`. Look for this line in the diagnostic.

~~~text
property failed: seed=47 iteration=0 shrink_steps=1 shrink_candidates=1 counterexample=0
~~~

The first iteration, numbered `0`, found a failure. The library tried one simpler input and accepted it because it still failed. The message shows the reduced input. Day zero is `1970-01-01`. Converting back gives `0`, while the edited predicate expects `1`.

Restore `== i64(days)` and repeat the command. The test passes again. Add explicit tests for important boundaries such as the [last day of the month](/en/sdk/system/time/). A fixed `seed` reproduces the sample, but the sample does not cover every day in the range.

## Read coverage for a file and a suite

Both versions can produce a separate report for each file. Give the second command its own output path to keep the first report.

~~~bash
teyra test tests/prices-test.te --coverage
teyra test tests/calendar-property-test.te --coverage --coverage-report calendar-coverage.json
~~~

The first command writes `.teyra/coverage/report.json`. In the tested builds the line for the price file ends with the following counts.

~~~text
tests/prices-test.te  lines 7/8 (87.5%)  branches 14/30 (46.7%)
~~~

Why are there so many branches for one subtraction? In `files[]` find the object whose `path` ends in `prices-test.te`. Its `lines[]` contains entries for both `discounted` and the generated `__teyra_test_main` function. To see whether the calculation ran, look for `function` equal to `discounted` and `hits > 0`. The `totals` field also includes SDK modules, so the overall percentages vary by version. Use the same approach to find `roundTrip` in the second report, `calendar-coverage.json`.

On `main` with the coverage merge fix, run the two files together.

~~~bash
teyra test tests --coverage --jobs 1 --coverage-report suite-coverage.json
~~~

Both files should appear in `suite-coverage.json`. For each one, compare `line_hits`, `line_total`, `branch_hits` and `branch_total` with its individual report. To read a report in Teyra, use [`loadCoverageReport`](/en/sdk/api/std/testing/coverage/#item-loadCoverageReport).

::: warning Preview 6
In `v0.106.0-preview.6` both tests pass, but merging this pair of files exits with status `1` and the message `coverage dump branch metadata changed between children`. Use the two separate calls above.
:::

## Check and format a program

Save this example as `src/main.te`. The two tests above are self-contained. Run the program separately to see what it does.

<<< @/../examples/owned-fields.te{te}

~~~bash
teyra check src/main.te
teyra check src/main.te --target x86_64-unknown-linux-gnu
teyra run src/main.te --memory-check
~~~

Both checks print `checked src/main.te`. The second checks the code for the specified target. The final command runs the program on the current machine.

~~~text
Inbox
Ready
~~~

First check the original formatting without writing to the file.

~~~bash
teyra fmt src/main.te --check
~~~

If you saved the example exactly as shown, the command prints `would reformat src/main.te` and exits with status `1`. Apply the edits, rerun the check and set a line length limit.

~~~bash
teyra fmt src/main.te
teyra fmt src/main.te --check
teyra lint src/main.te --max-line-length 100
~~~

The formatter splits the nested `new Note` expression over several lines. The second check and the linter succeed silently. Use the last two commands in CI. To see where a line exceeds the limit, temporarily lower it.

~~~bash
teyra lint src/main.te --max-line-length 30
~~~

The first diagnostic points at the column just beyond the limit.

~~~text
src/main.te:1:31: [max-line-length] line has 31 columns (maximum 30)
~~~

If a long line must preserve an exact URL, place `// lint-ignore-next-line max-line-length -- fixed URL` directly above it. The directive applies to the next line only. A blank line between it and the value breaks the exemption.

## See who owns the data

The `graph` command shows ownership and references between types. Save two representations of the same graph. Choose new paths for `-o`. Trying to write an existing `ownership.mmd` again reports `cannot create new generated output`.

~~~bash
teyra graph src/main.te --format mermaid -o ownership.mmd
teyra graph src/main.te --format json -o ownership.json
~~~

The file `ownership.mmd` contains this Mermaid source.

~~~text
graph TD
  n0["main::Entry"]
  n1["main::Note"]
  n2["opaque:string"]
  n0 -.->|borrow label| n2
  n0 ==>|owns~ note| n1
  classDef cycle fill:#fee,stroke:#c00
~~~

In the JSON output, `roots[0]` is `main::Entry` and `cycles` is empty. The `edges` array has two entries.

| Field | Destination | How to read it |
| --- | --- | --- |
| `label` | `opaque:string` | `kind = "borrow"`, `mutable = false`. A separate owner holds the string |
| `note` | `main::Note` | `kind = "owns"`, `indirect = true`. The `~` marks indirect ownership through `Owned<Note>` |

This explains why the program edits the title through `entry.note` and needs an external variable for the label. See the [ownership chapter](/en/book/ownership/) for more detail.

## Find imports and declarations

Use `index` for relationships between modules. To examine the generated code, request LLVM IR.

~~~bash
teyra index src/main.te --all-targets -o symbols.json
teyra emit-ir src/main.te -o program.ll
~~~

- In `symbols.json` this example without a manifest has five profiles for `macos`, `windows`, `linux`, `ios` and `android`. Pick an element of `profiles[]` and look in `modules[]` for a record whose `file` matches the top-level `entry`. Its `declarations[]` contains `Note`, `Entry` and `main`.
- In the same profile's `imports[]`, select records whose `from` matches `entry`. The `specifier` fields give the direct imports `std/io` and `std/memory`.
- In `program.ll` look for a definition starting with `define i32 @main(`. This is the entry point in LLVM IR.

For completion and go-to-definition, an editor launches `teyra lsp --stdio`. The command expects LSP messages on standard input. If the compiler reports `native language server is missing beside the compiler`, check for `teyra-lsp` alongside it.

## What else to check

| Risk | Tool |
| --- | --- |
| Exported JSON changed shape | [Snapshots](/en/sdk/api/std/testing/snapshot/#item-expectJsonSnapshot) with sorted keys. Enable updates to create a baseline, then return to comparison mode |
| A handler parsed a URL incorrectly | An [in-memory request](/en/sdk/api/std/testing/http/#item-mockRequest) and [app dispatch](/en/sdk/api/std/testing/http/#item-dispatchMockApp) |
| A large array gained an extra copy | An [array clone guard](/en/sdk/api/std/testing/#item-beginNoArrayClones) with `--memory-check`. Assert the result after the measurement because `expect` itself calls `clone` |
| An error left a partial state change | [Rollback and notification assertions](/en/sdk/state/reactivity/) |

[Assertions](/en/sdk/api/std/testing/) · [Generators](/en/sdk/api/std/testing/property/) · [Coverage](/en/sdk/api/std/testing/coverage/)
