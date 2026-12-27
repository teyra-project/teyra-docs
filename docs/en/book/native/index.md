# Native APIs and the ABI

Standard `std` libraries connect system features through adapters. For your own adapter, declare a signature with `import native fn` and supply the library and symbol names. The signature must match the function's ABI.

<<< @/../examples/typed-native.te{te}

Use `unsafe` at the foreign boundary. Check data width and alignment, allocation ownership, and callback lifetime. Stored Teyra references, raw `Pointer` values, and native handles carry distinct contracts.

## Platform packages

Teyra ships packages for AppKit, Foundation, UIKit, Win32, POSIX, Android, and system devices. A `native/…` import requires a matching target. The API pages list targets for each exported declaration. Use the application host as the starting point for a UI app.

[Native platform bindings](/en/sdk/api/#group-native) · [std/ffi API](/en/sdk/api/std/ffi/) · [Windows and lifecycle](/en/sdk/ui/app/)
