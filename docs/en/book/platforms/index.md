# Platform modules and assets

The compiler selects a platform-specific module for the target OS and architecture. Keep the shared implementation in a plain `.te` and put platform behavior in a file such as `.macos.te` or `.ios.te`.

`@cfg` selects declarations before binding. Use it for imports or low-level adapters that genuinely require a platform choice.

<<< @/../examples/target-conditions.te{te}

## Build-time assets

An import with `with { type: "text" }` embeds the file contents. Use `"json"` for parsed JSON and `"bytes"` for bytes. Keep the relative asset path within the project's source directory.

<<< @/../examples/module-assets.te{te}

Use [filesystem APIs](/en/sdk/system/files/) for data that changes after building. Run `teyra check --all-targets` when the manifest declares multiple targets. A native build also needs the target linker, sysroot, and platform dependencies.

## Build choices and runtime choices

Two builds for one OS can target different architectures. Computers of the same architecture can support different instruction sets. A single window can change width many times.

| Question | Where to look |
| --- | --- |
| Can I import a native symbol for this target? | Module variant or an adapter’s `@cfg` condition |
| Which OS and architecture does this build target? | [`platform` and `architecture`](/en/sdk/api/std/platform/) |
| Is a CPU extension available? | [`cpuFeatures`](/en/sdk/api/std/hardware/#item-cpuFeatures) |
| How many columns fit right now? | [Window context](/en/sdk/ui/layout/) and [navigation policy](/en/sdk/api/std/mobile_navigation_layout/) |

The example tests branch selection without executing any specialized instruction. The first `cpuFeatures` call populates a process-wide cache. Subsequent calls read the cached result.

<<< @/../examples/cpu-features-test.te{te}

To test a fallback set `TEYRA_DISABLE_FEATURES=avx2` before starting the test process. Names are case-insensitive. [`cpuOverrideStatus`](/en/sdk/api/std/hardware/#item-cpuOverrideStatus) reports rejected names. Forcing a feature changes only the SDK report. Never execute an instruction unsupported by the CPU or OS on the strength of a forced flag.
