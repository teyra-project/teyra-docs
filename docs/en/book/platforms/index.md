# Platform modules and assets

The compiler selects a platform-specific module for the target OS and architecture. Keep the shared implementation in a plain `.te` and put platform behavior in a file such as `.macos.te` or `.ios.te`.

`@cfg` selects declarations before binding. Use it for imports or low-level adapters that genuinely require a platform choice.

<<< @/../examples/target-conditions.te{te}

## Build-time assets

An import with `with { type: "text" }` embeds the file contents. Use `"json"` for parsed JSON and `"bytes"` for bytes. Keep the relative asset path within the project's source directory.

<<< @/../examples/module-assets.te{te}

Use [filesystem APIs](/en/sdk/system/files/) for data that changes after building. Run `teyra check --all-targets` when the manifest declares multiple targets. A native build also needs the target linker, sysroot, and platform dependencies.
