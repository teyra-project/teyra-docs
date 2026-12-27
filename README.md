# Teyra Docs

The [bilingual site](https://movpushmov.dev/teyra-language/) combines the landing page in `landing/`, the book and SDK guides in `docs/`, and shared Teyra programs in `examples/`.

## Build and check the site

Use Node.js 20.11 or newer and pnpm. Run these commands at the repository root.

~~~sh
pnpm install --frozen-lockfile
pnpm run build
pnpm run check
~~~

After installation the site builds offline from the saved SDK data in `data/`. The check runs reference tests, checks API coverage and inspects the generated site in `dist/`. Rebuild after editing the source. Use `pnpm run dev` while writing and `pnpm run preview` to serve the build under `/teyra-language/`. The release server supplies `install.sh`, `install.ps1` and `releases/` separately.

## Verify the book

Use a desktop Teyra compiler with its matching standard library and native toolchain. These shell examples assume sibling directories for a built `main` checkout and an unpacked `v0.106.0-preview.6` release. Adjust the paths for your machine.

~~~sh
MAIN=../teyra/bin/teyra
PREVIEW=../teyra-preview/bin/teyra

TEYRA="$MAIN" pnpm run run:examples
TEYRA="$MAIN" pnpm run check:book-tools --suite-coverage
TEYRA="$MAIN" pnpm run check:examples workshop-

TEYRA="$PREVIEW" pnpm run run:examples --preview
TEYRA="$PREVIEW" pnpm run check:book-tools
TEYRA="$PREVIEW" pnpm run check:examples --preview workshop-
~~~

- `run:examples` builds and runs an explicit list of local programs. It checks stdout, stderr and exit status. To run one exercise, append a name such as `workshop-await`.
- `check:book-tools` runs the project, diagnostics, formatting, test, coverage, graph, index and IR exercises in a temporary directory. It checks the LSP handshake when `teyra-lsp` is installed. Preview 6 needs separate coverage reports. Add `--suite-coverage` on `main` to check the merged report too.
- `check:examples` type-checks programs and runs files containing tests with `--memory-check`. Remove `workshop-` for the full collection. Use `--skip-providers` to omit provider examples.

`TEYRA` selects the executable and defaults to `teyra` on `PATH`. The `--preview` flag on the example scripts skips `examples/main/`. Each script works on temporary copies.

## Refresh the SDK reference

Only run this when updating the saved data. The compiler repository must contain the local `main` branch and the Preview tag. Verify the unpacked release first. Use a compiler built from the same `main` revision for all three steps.

~~~sh
TEYRA="$MAIN" pnpm run refresh:api ../teyra ../teyra-preview/bin v0.106.0-preview.6
TEYRA="$MAIN" pnpm run check:calls --write
TEYRA="$MAIN" pnpm run refresh:examples ../teyra
pnpm run build
pnpm run check
~~~

These commands regenerate the export catalog, call checks and examples from SDK tests. Review the changed declarations and update the bilingual descriptions in `data/notes/`. For a temporary comparison of uncommitted SDK edits, `refresh:api` accepts `--working-tree`. Repeat the committed refresh before tracing examples, which require a Git revision.
