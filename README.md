# Teyra Docs

The bilingual website at [movpushmov.dev/teyra-language](https://movpushmov.dev/teyra-language/). The landing is in `landing/`, the book and SDK recipes are in `docs/`, and their shared Teyra samples are in `examples/`.

~~~sh
pnpm install --frozen-lockfile
pnpm run build
pnpm run check
TEYRA=/path/to/teyra pnpm run check:examples
~~~

Use `pnpm run dev` to work on the documentation and `pnpm run preview` to serve the built site. Deploy `dist/` under `/teyra-language/`. The release server provides `install.sh`, `install.ps1`, and `releases/` separately.

## Refresh the SDK reference

The site builds offline from `data/sdk-api.json.gz`. To update it, verify and unpack the published Preview for your host and use a compiler checkout containing that release tag and the local `main` branch.

~~~sh
node scripts/sdk/refresh.mjs /path/to/teyra /path/to/preview/bin v0.106.0-preview.6
pnpm run build
pnpm run check
~~~

Append `--working-tree` to the refresh command to preview uncommitted SDK changes. It reads the local standard library, native packages and export catalog, and still builds the parser from `main` in a temporary directory. Unpublished declarations are marked as local and have no source link.

The standard library reference lists the current modules and exports. It uses the selected Preview to mark declarations that are available only in newer sources. Removed names do not reappear in search when an older Preview is used.

The refresh verifies every bundled standard module against its manifest, parses both versions with Teyra's own parser, and reports the modules whose source or availability differs. It also includes native packages from each version's manifest. Review any missing declarations reported by the refresh before updating the saved reference.
