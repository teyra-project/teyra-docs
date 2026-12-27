# Extensions and contracts

Suppose a separate module calculates a price. Start with the inputs, result and resource lifetime. A discount formula can take and return an integer number of cents. An editor that holds a document from another runtime needs a way to keep a reference alive and release it later.

| Task | Start here |
| --- | --- |
| Pass values and manage object lifetimes | [Sessions and operations](/en/sdk/api/std/interop/core/) |
| Compile a formula supplied as text | [Source adapter](/en/sdk/api/std/interop/source/) |
| Load different kinds of extensions from manifests | [Mod host](/en/sdk/api/std/interop/mods/) |
| Call an engine directly | [JavaScript, Python and WebAssembly](/en/sdk/runtime/engines/) |
| Get an object from a system library | [Objective-C, COM and WinRT](/en/sdk/runtime/bridges/) |

## Give a second owner a separate ticket

The host offers an ABI version range and a mask of required features. Version 1.0 supports copied values, operation cancellation and opaque references. The example only requires value exchange. The ticket returned by `put` lets the caller read a value in this session.

<<< @/../examples/interop-session-test.te{te}

Copying a ticket number does not extend the resource lifetime. `retain` issues a second ticket, so the second owner still has access after `release(first)`. For a foreign object, use `adoptReference` with a disposal function. Access it through `withReference` and finish using the object before the callback returns. Releasing the last ticket inside the callback still leaves the object alive for the duration of that callback.

One session supports up to 16,384 live tickets and 256 operations. Schedule `finish` with `defer` as soon as `begin` succeeds. Check `operation.check()` between chunks of long-running work. `session.close()` stops admission, revokes tickets and requests cancellation. The `onShutdown` callback runs after resources are released. Check `closed()` to see whether shutdown has completed.

## Compile a formula once

For `Integer` mode, export `evaluate(value: i64): i64`. This example subtracts one tenth of the subtotal with integer division. A subtotal of 210 cents becomes 189. Pass the absolute compiler path and a dedicated application work directory.

<<< @/../examples/interop-source.te{te}

On `main` the integer driver accepts the full `i64` range. For example, `quote` returns `8100000000` for a subtotal of `9000000000`. Release and development builds have separate cache keys. On Preview 6, keep inputs in the `int` range and give builds with different settings separate work directories.

Check `program.cached()` on subsequent opens. The key includes the source, compiler version and settings. Keep one `SourceProgram` open for a series of calls. Each execution starts a child process.

- `close()` releases the handle and leaves the build in the cache.
- `remove()` requests removal of this build. In main `evalInteger` and `evalText` close their handles and preserve shared builds. Preview requests removal after a one-shot call even on a cache hit.
- `clearSourceCache` clears the entire cache under the work root. Finish programs using it first.

`SourceProfile.Sandbox` checks source text and rejects imports, `native` and `unsafe` among other constructs. Filesystem, network and process resource restrictions require separate configuration. For [execution with an external isolation tool](/en/sdk/api/std/interop/sandbox/), inspect the arguments returned by `buildModSandboxCommand` and check that the selected runtime is installed. `None` starts the command directly. Restrict write access to the work directory and cache to trusted parties.

## Update an extension

1. Create a manifest with an ID, version, kind and source. The host requires trust for Python and Node. A core WebAssembly mod exports `evaluate` and receives an empty import object.
2. When using the [package store](/en/sdk/api/std/interop/package/), choose shared-key verification or the publisher's public key. Installation checks the package and registers its version. The registry lives in the store instance. `load` reads the saved source for a registered version. If files may have changed, verify them against a trusted manifest again before execution.
3. Pin exact dependencies with `resolveModPackages` or select matching versions with `resolveModPackagesWithRanges`. Use three numeric fields such as `1.4.2`. This parser rejects prerelease suffixes.
4. During hot reload, use `loadPinned` for extensions that retain callbacks. Stop calls and close the extension before releasing the code generation and closing the host.
