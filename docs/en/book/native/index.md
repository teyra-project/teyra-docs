# Native APIs and the ABI

Standard `std` libraries connect system features through adapters. For your own adapter, declare a signature with `import native fn` and supply the library and symbol names. The signature must match the function's ABI.

<<< @/../examples/typed-native.te{te}

Use `unsafe` at the foreign boundary. Check data width and alignment, allocation ownership, and callback lifetime. Stored Teyra references, raw `Pointer` values, and native handles carry distinct contracts.

## Platform packages

Teyra ships packages for AppKit, Foundation, UIKit, Win32, POSIX, Android, and system devices. A `native/…` import requires a matching target. The API pages list targets for each exported declaration. Use the application host as the starting point for a UI app.

[Native platform bindings](/en/sdk/api/#group-native) · [std/ffi API](/en/sdk/api/std/ffi/) · [Windows and lifecycle](/en/sdk/ui/app/)

## When native code retains a callback

A function may return before the final event arrives. If an external API keeps a function pointer, its code and context must stay available until all callbacks have returned. This includes module replacement during development.

Here a [generation](/en/sdk/api/std/retained_callback_registration/#item-RetainedCallbackGeneration.make) represents one loaded version. The first `retire` attempt blocks further registrations but fails while an admission remains active. After `release` the second attempt succeeds.

<<< @/../examples/retained-generation-test.te{te}

For a real registration use [`makeRetainedCallbackRegistrationWithGeneration`](/en/sdk/api/std/retained_callback_registration/#item-makeRetainedCallbackRegistrationWithGeneration). A native callback puts scalar values into the [mailbox](/en/sdk/api/std/retained_callback_mailbox/). The owner calls `drain` and monitors `dropped`.

The `stopAndQuiesce` contract requires detaching the source and waiting for all in-flight calls to finish. If this fails, retain the registration and retry the stop. Release the mailbox and unload the provider only after stop is confirmed. In an `unsafe` adapter the author must uphold this contract.

## Connect a library

- [Pass a value or reference to an extension](/en/sdk/runtime/extensions/) and agree on operation lifetime.
- [Call JavaScript, Python or WebAssembly](/en/sdk/runtime/engines/) from Teyra.
- [Adopt an Objective-C or COM object](/en/sdk/runtime/bridges/) and release it on the right thread.
