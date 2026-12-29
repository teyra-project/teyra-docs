# Teyra Docs

The [bilingual site](https://movpushmov.dev/teyra-language/) combines the landing page in `landing/`, the book and SDK guides in `docs/`, and shared Teyra programs in `examples/`.

## Build and check the site

Use Node.js 20.11 or newer and pnpm. Run these commands at the repository root.

~~~sh
pnpm install --frozen-lockfile
pnpm run build
pnpm run check
~~~

After installation the site builds offline from the saved SDK data in `data/`. The check runs SDK tests, checks API coverage and inspects the generated site in `dist/`. Rebuild after editing the source. Use `pnpm run dev` while writing and `pnpm run preview` to serve the build under `/teyra-language/`. The release server supplies `install.sh`, `install.ps1` and `releases/` separately.

Local builds and Git commits do not update the public site. After deploying the validated static files, keep the same `dist/` and run `pnpm run check:public`. This command makes read-only HTTPS requests for both languages, the API search data and the sitemap. It compares the response bytes with the local build and reports stale pages even if the server returns HTTP 200. Append any changed routes, for example `pnpm run check:public sdk/system/sensors/ en/sdk/system/sensors/`. The release server has its own checks for the installer and binaries.

## Organize SDK documentation by library

Start at [SDK](https://movpushmov.dev/teyra-language/sdk/). A library lives at its actual import path, for example [`std/ui/application`](https://movpushmov.dev/teyra-language/sdk/std/ui/application/). Navigation, links, syntax packages and the search index share the same library tree. A directory without an import leads to its children. Platform bindings are grouped under `native`. Keep new links in that tree. The old `sdk/api/` paths only redirect existing bookmarks.

For a new library or task, work in this order.

1. Check the import in the active catalog. Add a concise Russian and English label to `data/libraries.json` for a new top-level `std` section. Check `scripts/sdk/groups.mjs` for the most useful guide. A syntax extension also needs the matching compiler grammar and a checked program that imports it.
2. Start with a concrete task. Put the complete program in `examples/`. Check new snippets with the tagged compiler and the development build. Cover the normal path and a meaningful boundary in the same example. Use a second program when the setup or outcome changes. For instance, window focus events and changing the native title bar are separate tasks. Keep companion files adjacent or use relative imports.
3. Register the program in `data/recipes/*.json`. Include the primary `module`, `symbols`, `file` and paired Russian and English `question`, `answer` and `expect` strings. Use `guide` to override the default chapter or `platforms` when a program needs a specific OS. State the prerequisite and what the reader can observe. Distinguish type checking, simulated events and physical device tests.
4. Add reusable details under `data/contracts/*.json`. A call can explain `purpose`, `params`, `returns` and `errors`. A type can describe its `members`. Use a name for all overloads or `method(a,b?)` for a particular shape. Explicit imports and matching source declarations connect the same program to other libraries. Keep its source in one place.
5. Link both guide editions to the library or include the same source with `<<< @/../examples/file.te{te}`. The article shows examples first and the complete API below. Use `/sdk/std/ui/application/#item-UIApplication.on` for a declaration or `#use-window-focus` for a task. English URLs start with `/en/`.

Run `TEYRA="$MAIN" node scripts/check-examples.mjs <filename>` and repeat with `TEYRA="$PREVIEW"` and `--preview` for shared examples. Run the offline site checks above. They validate both languages, the links from guides to code, target availability, search results by import path and the typed declarations. Passing these checks does not establish that hardware, system permissions or an external service are available.

### Run the random badge example on WASI

Use a compiler that includes the WASI ownership fix (`ef73e21a`) and a WASI SDK with Clang, wasm-ld and wasi-libc. Set `WASI_SDK_PATH` to its installation directory and `CANDIDATE` to the compiler executable.

~~~sh
TEYRA="$CANDIDATE" TEYRA_CLANG="$WASI_SDK_PATH/bin/clang" pnpm run check:wasi
~~~

This optional test builds the actual `std/random` example for `wasm32-wasip1` in both development and production modes. It checks all four colors, errors from the random source and stdout, and a draw with the system random source. `check:examples` verifies types in the WASI branch. Earlier compilers can pass that check and still fail to emit the module.

## Look up an SDK declaration offline

Search the saved SDK data without building the site or running Teyra. Use `module#name` for an exact export, a module path for its declarations, or a free query for names, signatures and descriptions. Preserve case when names differ only in capitalization. For example, `std/bytes#byteParts` selects the function and `std/bytes#ByteParts` selects the struct. Quote queries that contain spaces or parentheses.

~~~sh
node scripts/sdk/lookup.mjs 'std/ui/kit/controls#NumberInput.stepUp' --version main
pnpm run lookup:api stepUp --lang en --limit 3
node scripts/sdk/lookup.mjs 'std/text#split' --version preview --json
node scripts/sdk/lookup.mjs 'std/text' --limit 5
node scripts/sdk/lookup.mjs --help
~~~

The defaults are both SDK versions, Russian and five results. Select a release with `--version main` or `--version preview`, a language with `--lang ru` or `--lang en`, and a positive result count with `--limit N`. Each overload has its own result and documentation anchor. A signature shared by both versions lists both source locations.

For scripts, use `node scripts/sdk/lookup.mjs … --json` or `pnpm --silent run lookup:api … --json`. The report includes the total match count before limiting and a `results` array. Each entry includes the declaration, localized description, documentation URL and a `sources` map keyed by edition. Use its `ref`, `file` and `line` in the matching SDK checkout. Compiler built-ins may have no source file.

For callable exports, `import` and `call` show usage. Save `example` as `example.te` and run `checkCommand` to reproduce a type check. Both fields are optional. The empty `main` satisfies the standalone entry point requirement without invoking the example. Check `exampleChecks.main` and `exampleChecks.preview` for the per-edition result. Each available record has `ref`, `target`, `passed` and an optional SDK error `location`. The `checkedRef` and `checkedTarget` fields identify the example being shown. A Preview-only lookup that fails the release check keeps its signature and includes a localized `warning`. It returns `null` for `example`, `call` and the checked pair. Native callbacks are marked with `nativeCallback`. The `test` field contains an excerpt from the pinned `main` revision when available. It is `null` for Preview-only queries. The command validates the same catalog, annotations and saved checks as the reference site.

Exit status 0 means a match or help, 1 means no match (`results: []` in JSON), and 2 means invalid arguments or inconsistent SDK data. Diagnostics go to standard error.

### Export the offline CLI reference

In a matching Teyra source checkout, generate the standard manifest with
`teyra run tools/generate_std_bundle.te -- --project .`. From this docs checkout run

```sh
node scripts/sdk/export-cli.mjs --compiler ../teyra
node scripts/sdk/export-cli.mjs --compiler ../teyra --check
```

The exporter reads the active book snapshot and checks its pinned SDK inputs against the
compiler checkout. Refresh the snapshot first if those sources differ. Commit the generated
`compiler/sdk/catalog_data.te` with the compiler. Rebuild Teyra to update the bundled index.
After rebuilding, compare the running compiler against the snapshot over MCP.

```sh
node scripts/sdk/check-cli.mjs --teyra ../teyra/build/teyra
node scripts/sdk/check-cli.mjs --teyra ../teyra/build/teyra --lang ru
```

Each pass verifies the localized descriptions, imports, signatures and targets, follows paginated
responses and compares the source of scenarios and previously checked calls.
It verifies the contents of the index. Use the example test suites to execute
the code. Users can search offline without Node.js or a copy of this repository.

```sh
teyra sdk search "virtual list"
teyra sdk inspect 'std/ui/kit/virtual#VirtualList' --target ios --json
teyra sdk examples 'std/ui/kit/virtual#VirtualList' --lang ru
```

A scenario includes the original files and command. A project snippet has an
`appendForCheck` entry for a standalone check. A `typecheck` example has an empty
`main` and its checked target. It only demonstrates a valid call. The CLI omits
unchecked calls and callbacks that are invoked by the native host.

## Verify the book

Use a desktop Teyra compiler with its matching standard library and native toolchain. These shell examples assume sibling directories for a built `main` checkout and an unpacked `v0.106.0-preview.8` release. Adjust the paths for your machine.

~~~sh
MAIN=../teyra/bin/teyra
PREVIEW=../teyra-preview/bin/teyra

TEYRA="$MAIN" pnpm run run:examples
TEYRA="$MAIN" pnpm run check:book-tools --suite-coverage
TEYRA="$MAIN" pnpm run check:examples workshop-

TEYRA="$PREVIEW" pnpm run run:examples --preview
TEYRA="$PREVIEW" pnpm run check:book-tools --suite-coverage
TEYRA="$PREVIEW" pnpm run check:examples --preview workshop-
~~~

- `run:examples` builds and runs an explicit list of local programs. It checks stdout, stderr and exit status. To run one exercise, append a name such as `workshop-await`.
- `check:book-tools` runs the project, diagnostics, formatting, test, coverage, graph, index and IR exercises in a temporary directory. When `teyra-lsp` is installed, it checks hover, definition and completion on an open document. Use `--suite-coverage` to compare the merged report with both single-file reports.
- `check:examples` type-checks programs and runs files containing tests with `--memory-check`. Remove `workshop-` for the full collection. Use `--skip-providers` to omit provider examples.

`TEYRA` selects the executable and defaults to `teyra` on `PATH`. Run the example scripts with `--preview` and set `TEYRA` to the binary from the release archive. The Preview pass identifies examples that import modules exclusive to `main`. It lists those files and runs the remaining examples, including shared examples in `examples/main/`. Each script works on temporary copies.

### Run examples with native dependencies

Start with `pnpm run check:examples --preview --skip-providers`. To reuse downloaded native source archives offline, set `TEYRA_EXAMPLE_ARCHIVES` to a directory containing the compiler's SHA-256-named `.tar.gz` files. The script copies these into the temporary build tree. The compiler still verifies the checksums.

For the optional integration tests, install the providers used by the selected examples. On macOS with Homebrew Python and libnghttp2, the following runs the Python, HTTP/2 and FFV1 tests. First [build the FFV1 bridge](docs/en/sdk/media/encoding/index.md) from the matching Teyra checkout and set `TEYRA_FFMPEG_ENCODER_LIBRARY` to its absolute path.

~~~sh
export TEYRA_PYTHON_LIBRARY="$(brew --prefix python@3)/Frameworks/Python.framework/Versions/Current/Python"
nghttp2="$(brew --prefix libnghttp2)/lib"
DYLD_FALLBACK_LIBRARY_PATH="$nghttp2:/usr/local/lib:/usr/lib" \
  TEYRA="$MAIN" node scripts/check-examples.mjs --python --ffv1 \
  interop-python.te recipe-server-h2-native-test.te recipe-server-h2-driver-test.te ffv1.te
~~~

On macOS, invoke Node directly for this test. A package script may launch a system shell that drops `DYLD_FALLBACK_LIBRARY_PATH` before starting the tests.

`--source` also runs the source-package fixture. `--display` renders one frame in a hidden window and requires a graphics session. Omit filename filters to run the whole collection. Without the fixture flags, the script can check a helper's types without exercising its native runtime.

## Refresh SDK libraries

Only run this when updating the saved data. The compiler repository must contain the local `main` branch and the Preview tag. Verify the archive against the installer manifest before unpacking it. The development and release compilers can print the same `--version` string. Use a compiler built from the same `main` revision for the main checks. The Preview pass requires the executable from the unpacked release, including its matching standard library.

~~~sh
TEYRA="$MAIN" pnpm run refresh:api ../teyra ../teyra-preview/bin v0.106.0-preview.8
TEYRA="$MAIN" pnpm run check:calls --write
TEYRA="$MAIN" pnpm run refresh:examples ../teyra
TEYRA="$MAIN" pnpm run check:typed --all --write
TEYRA="$PREVIEW" pnpm run check:typed --preview --all --write
TEYRA_DOC_DATA="$PWD/data/next" pnpm run check:api
pnpm run activate:api
pnpm run build
pnpm run check
~~~

The first five commands write to `data/next/`. Once the catalog is ready, you can run the remaining checks in parallel. Use a separate absolute `TEYRA_DOC_DATA` path per candidate to run two updates at once. Use that same path for the checks and for `activate:api`. Leave it unset in a reader's shell.

`check:calls` instantiates the public API using concrete types, including test implementations of transport interfaces. `check:typed` separately compiles the expanded snippets shown to readers. Each example has a separate file and imports. By default it covers record and transport examples. Append `std/forms std/mail` to select modules or `--all` for a full pass. Full checks import files in groups by module and target, then retry any failures individually. Set `JOBS=4` to bound parallelism. Native callbacks require a host and only have an argument-order example.

A failed full check exits with code 1. Fix any main failures before activation. For Preview, `--write` keeps a complete report even when the released SDK rejects an example. Inspect each failure. Fix invalid examples and rerun both passes whenever the snippet or its target changes. When the released compiler rejects a moved import, the checker requires the precise example, a matching import in its source and a module exclusive to the new catalog. The compatibility page explains which import needs a source build. A recorded Preview issue normally points to a location in the embedded SDK. Document each confirmed cause in `data/preview-issues.json` under the exact release. List the affected source locations as `module:line` relative to `std/`, or `native/platform/module:line` for a native SDK module. Review the source at that location before writing the Russian and English explanations. When a diagnostic has no position, verify the precise cause and use a named code with the exact probe ID and static compiler message. Never include paths or input data. To classify previously unresolved failures, rerun the Preview command with `--resolve` using the same verified binary. This checks the saved digest, replays the affected examples in isolation and requires the same set of failures. It cannot promote a failure to a pass. Both language editions list these issues on `sdk/compatibility/`. The reports include the catalog revision, release, target and a digest of the checked sources. They exclude raw diagnostics and local paths.

Review the changed declarations and update the bilingual descriptions in `data/notes/`. To inspect one candidate before activation, run `TEYRA_DOC_DATA="$PWD/data/next" node scripts/sdk/check-reference.mjs`. The same override works for the offline lookup and site build. For an uncommitted comparison, `refresh:api` accepts `--working-tree`. Repeat the committed refresh before collecting test examples.

`activate:api` validates a private copy of all five files, then switches the local reference in one step. If validation fails, the previous snapshot stays active. Readers already using it can finish. A checkout without a marker reads the original `data/sdk-*.json.gz` set. The command leaves prior verified data intact and does not deploy a site.

### Writing API notes

Keep one Russian and one English explanation for each public call. Start with what the caller wants to do. Include the default, resource lifetime or failure case when it affects the choice of overload. In `data/notes/*.txt` a header selects the defining module. Its notes also apply to re-exports.

~~~text
[std/collections]
map(self,callback)@callback=fn(T,int):U | Создаёт массив, передавая в функцию каждый элемент и его индекс с нуля. | Build an array by passing each item and its zero-based index to the callback.
~~~

Use `name` for a shared explanation, `name()` for a parameterless overload or `name(a,b?)` for the public parameter list with a trailing default. Copy the list from `parameterNames(variant)`. It drops a method receiver, while a free function can take a parameter literally named `self`. Where names alone are ambiguous, add one or more `@parameter=Type` clauses. Write the declared type without whitespace and replace `|` with `%7C`. The most specific matching typed selector wins within the same shape. Equal matches, duplicate selectors, unused notes and missing explanations fail verification. Run `node --test scripts/sdk/tests/*.test.mjs` and `node scripts/sdk/check-reference.mjs` against matching snapshots.
